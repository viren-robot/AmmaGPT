import { maskPhone, phoneConfigured } from "./phone";
import { createHmac, timingSafeEqual } from "node:crypto";
import { TRIAL_DAYS, PLANS, type PlanId, type PrepaidPlan } from "./plans";
import { redisEnabled, store } from "./redis";

export { PLANS, type PlanId, type PrepaidPlan };

/*
 * 10 free days (once per account), then a one-time pass (Razorpay Orders, no AutoPay mandate, no renewal):
 * ₹99 for 1 month, ₹499 for 6 months or ₹899 for a year. The older ₹99/month auto-renewing subscription
 * code is kept only for anyone who already started one.
 * Each learner's billing record lives in Redis under `billing:<userId>`.
 * Billing switches on only when Razorpay and Redis are both configured; until then AmmaGPT is free.
 */

const KEY_ID = process.env.RAZORPAY_KEY_ID;
const KEY_SECRET = process.env.RAZORPAY_KEY_SECRET;
const PLAN_ID = process.env.RAZORPAY_PLAN_ID;

export const billingEnabled = Boolean(redisEnabled && KEY_ID && KEY_SECRET && PLAN_ID);
/** Free trial length: 10 days from an account's first sign-in, once per account. */
export const TRIAL_MS = TRIAL_DAYS * 24 * 60 * 60 * 1000;
const GRACE_MS = 24 * 60 * 60 * 1000; // a renewal charge can land a little after the period ends
const RECHECK_MS = 5 * 60 * 1000;

const redis = billingEnabled ? store : null;

type BillingRecord = {
  trialStart: number;
  subId?: string;
  paidUntil?: number;
  status?: string;
  checkedAt?: number;
  /** The plan that paid for the current access. */
  plan?: PlanId;
  /** A prepaid order waiting for payment, and which plan it's for. */
  orderId?: string;
  orderPlan?: PrepaidPlan;
  /** Sign-in email, so an admin can recognise the account. */
  email?: string;
  /** Referrals: this account's own code, who referred it, and whether its friend discount has been used. */
  refCode?: string;
  referredBy?: string;
  refUsed?: boolean;
  /** The order waiting for payment was given the friend discount. */
  orderDiscount?: boolean;
  /** Verified mobile number (E.164). One free trial per number. */
  phone?: string;
};

export type Access =
  | { enabled: false }
  | {
      enabled: true;
      state: "trial" | "active" | "expired";
      trialEndsAt: number;
      paidUntil: number | null;
      /** Razorpay subscription status, e.g. active, cancelled. */
      status: string | null;
      /** True once the learner has asked to stop renewing. */
      cancelling: boolean;
      /** The plan that paid for the current access, if any. */
      plan: PlanId | null;
      /** An older auto-renewing monthly subscription is running (so one-time passes aren't offered until it's cancelled). */
      monthlyActive: boolean;
      /** Percent off this learner's next purchase (friend referral), or 0. */
      discount: number;
      /** Can still enter a friend's referral code (never bought a plan, no code yet). */
      canUseCode: boolean;
      /** Must verify a phone number by SMS before using Amma (not needed while a paid plan is active). */
      phoneNeeded: boolean;
      /** The verified number, masked (e.g. "+91 98•••••210"), or null. */
      phone: string | null;
    };

const key = (uid: string) => `billing:${uid}`;

const USERS = "billing:users"; // every account that has a billing record, for the admin page

async function load(uid: string): Promise<BillingRecord> {
  // The first time we see a learner, their 10 free days start. It is never reset, so each account gets it once.
  const isNew = Number(await redis!.hsetnx(key(uid), "trialStart", String(Date.now()))) === 1;
  if (isNew) await redis!.sadd(USERS, uid);
  const rec = (await redis!.hgetall(key(uid))) ?? {};
  const num = (v: unknown) => (v == null || v === "" ? undefined : Number(v));
  return {
    trialStart: num(rec.trialStart) ?? Date.now(),
    subId: rec.subId ? String(rec.subId) : undefined,
    paidUntil: num(rec.paidUntil),
    status: rec.status ? String(rec.status) : undefined,
    checkedAt: num(rec.checkedAt),
    plan: rec.plan && String(rec.plan) in PLANS ? (String(rec.plan) as PlanId) : rec.subId && num(rec.paidUntil) ? "monthly" : undefined,
    orderId: rec.orderId ? String(rec.orderId) : undefined,
    orderPlan: rec.orderPlan && String(rec.orderPlan) in PLANS ? (String(rec.orderPlan) as PlanId) : undefined,
    email: rec.email ? String(rec.email) : undefined,
    refCode: rec.refCode ? String(rec.refCode) : undefined,
    referredBy: rec.referredBy ? String(rec.referredBy) : undefined,
    refUsed: rec.refUsed === "1" || rec.refUsed === 1 || rec.refUsed === true,
    orderDiscount: rec.orderDiscount === "1" || rec.orderDiscount === 1 || rec.orderDiscount === true,
    phone: rec.phone ? String(rec.phone) : undefined,
  };
}

async function save(uid: string, patch: Partial<BillingRecord>) {
  const clean = Object.fromEntries(
    Object.entries(patch)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [k, typeof v === "boolean" ? (v ? "1" : "") : String(v)]),
  );
  if (Object.keys(clean).length) await redis!.hset(key(uid), clean);
}

async function razorpay<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: init?.method ?? "GET",
    headers: {
      Authorization: `Basic ${Buffer.from(`${KEY_ID}:${KEY_SECRET}`).toString("base64")}`,
      "Content-Type": "application/json",
    },
    body: init?.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Razorpay ${res.status}: ${JSON.stringify(data).slice(0, 300)}`);
  return data as T;
}

type RzpSubscription = { id: string; status: string; current_end?: number | null; ended_at?: number | null };

/** Pull the latest subscription state from Razorpay and store it. */
async function sync(uid: string, rec: BillingRecord): Promise<BillingRecord> {
  if (!rec.subId) return rec;
  const sub = await razorpay<RzpSubscription>(`/subscriptions/${rec.subId}`);
  const periodEnd = sub.current_end ? sub.current_end * 1000 + GRACE_MS : undefined;
  const next: BillingRecord = {
    ...rec,
    status: sub.status,
    checkedAt: Date.now(),
    // Only ever extend access; a cancelled plan stays usable until its paid period ends.
    paidUntil: periodEnd && periodEnd > (rec.paidUntil ?? 0) ? periodEnd : rec.paidUntil,
  };
  await save(uid, next);
  return next;
}

function toAccess(rec: BillingRecord): Access {
  const now = Date.now();
  const trialEndsAt = rec.trialStart + TRIAL_MS;
  const paid = (rec.paidUntil ?? 0) > now;
  const cancelling = rec.status === "cancelled" || rec.status === "completed";
  const granted = paid && rec.status === "granted";
  return {
    enabled: true,
    state: paid ? "active" : now < trialEndsAt ? "trial" : "expired",
    trialEndsAt,
    paidUntil: rec.paidUntil ?? null,
    status: rec.status ?? null,
    cancelling,
    plan: paid && !granted ? (rec.plan ?? null) : null,
    monthlyActive: paid && !granted && rec.plan === "monthly" && rec.status !== "prepaid" && !cancelling,
    discount: rec.referredBy && !rec.refUsed ? REF_PERCENT : 0,
    canUseCode: !rec.referredBy && !hasBought(rec),
    phoneNeeded: phoneConfigured && !rec.phone && !paid,
    phone: rec.phone ? maskPhone(rec.phone) : null,
  };
}

/** Where this learner stands: free trial, paid, or needs to subscribe. Fails open if billing storage is down. */
export async function getAccess(uid: string, email?: string | null): Promise<Access> {
  if (!billingEnabled) return { enabled: false };
  try {
    let rec = await load(uid);
    if (email && rec.email !== email) {
      await save(uid, { email });
      await redis!.sadd(USERS, uid); // also lists accounts created before the admin page existed
    }
    const lapsed = (rec.paidUntil ?? 0) <= Date.now();
    const stale = !rec.checkedAt || Date.now() - rec.checkedAt > RECHECK_MS;
    if (rec.subId && lapsed && stale) rec = await sync(uid, rec).catch((e) => (console.error(e), rec));
    return toAccess(rec);
  } catch (e) {
    console.error("billing: getAccess failed", e);
    return { enabled: false };
  }
}

/** For the AI routes: a 402 response when the free trial is over and there's no subscription. */
export async function paywall(uid: string): Promise<Response | null> {
  const a = await getAccess(uid);
  if (a.enabled && a.phoneNeeded)
    return Response.json({ error: "Please verify your mobile number to start learning with Amma.", code: "phone_required" }, { status: 403 });
  if (a.enabled && a.state === "expired")
    return Response.json(
      { error: "Your 10 free days are over. Choose a plan (from ₹99) to keep learning with Amma.", code: "payment_required" },
      { status: 402 },
    );
  return null;
}

/** Start a ₹99/month auto-renewing subscription (legacy: no longer offered in the app). */
export async function createSubscription(uid: string) {
  const sub = await razorpay<RzpSubscription>("/subscriptions", {
    method: "POST",
    body: { plan_id: PLAN_ID, total_count: 120, customer_notify: 1, notes: { userId: uid } },
  });
  await save(uid, { subId: sub.id, status: sub.status, checkedAt: 0 });
  return { subscriptionId: sub.id, keyId: KEY_ID! };
}

/** Check Razorpay's checkout signature, then mark the learner as paid. */
export async function verifyPayment(
  uid: string,
  p: { razorpay_payment_id: string; razorpay_subscription_id: string; razorpay_signature: string },
): Promise<Access> {
  const rec = await load(uid);
  if (p.razorpay_subscription_id !== rec.subId) throw new Error("Subscription does not match this account");
  const expected = createHmac("sha256", KEY_SECRET!).update(`${p.razorpay_payment_id}|${p.razorpay_subscription_id}`).digest();
  const given = Buffer.from(p.razorpay_signature, "hex");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw new Error("Invalid payment signature");

  // The signature proves the first payment went through. Give a month now, then confirm with Razorpay.
  const provisional = Date.now() + 31 * 24 * 60 * 60 * 1000;
  await save(uid, { paidUntil: Math.max(provisional, rec.paidUntil ?? 0), status: "active", plan: "monthly" });
  const synced = await sync(uid, { ...rec, plan: "monthly", paidUntil: Math.max(provisional, rec.paidUntil ?? 0) }).catch(() => null);
  return toAccess(synced ?? (await load(uid)));
}

/** Stop renewing at the end of the paid month. */
export async function cancelSubscription(uid: string): Promise<Access> {
  const rec = await load(uid);
  if (!rec.subId) return toAccess(rec);
  await razorpay(`/subscriptions/${rec.subId}/cancel`, { method: "POST", body: { cancel_at_cycle_end: 1 } }).catch(async (e) => {
    // Subscriptions that never started can't be scheduled; cancel them now.
    console.error(e);
    await razorpay(`/subscriptions/${rec.subId}/cancel`, { method: "POST", body: { cancel_at_cycle_end: 0 } });
  });
  await save(uid, { status: "cancelled" });
  return toAccess({ ...rec, status: "cancelled" });
}

const addMonths = (from: number, months: number) => {
  const d = new Date(from);
  d.setMonth(d.getMonth() + months);
  return d.getTime();
};

/** Start a one-time payment for a 6-month or 1-year pass. */
export async function createOrder(uid: string, plan: PrepaidPlan) {
  const rec = await load(uid);
  const a = toAccess(rec);
  if (a.enabled && a.monthlyActive)
    throw new PlanConflict("You have an auto-renewing monthly plan. Cancel it in Settings first, then buy a one-time plan.");
  const discounted = a.enabled && a.discount > 0;
  const amount = discounted ? discountedAmount(PLANS[plan].amount, a.discount) : PLANS[plan].amount;
  const order = await razorpay<{ id: string; amount: number; currency: string }>("/orders", {
    method: "POST",
    body: { amount, currency: "INR", receipt: `amma_${plan}_${Date.now()}`, notes: { userId: uid, plan, ...(discounted ? { referral: "friend-20" } : {}) } },
  });
  await save(uid, { orderId: order.id, orderPlan: plan, orderDiscount: discounted });
  return { orderId: order.id, amount: order.amount, currency: order.currency, keyId: KEY_ID!, plan };
}

export class PlanConflict extends Error {}

/** Check the order payment signature, then add the pass's months to the learner's access. */
export async function verifyOrder(
  uid: string,
  p: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string },
): Promise<Access> {
  const rec = await load(uid);
  if (!rec.orderId || !rec.orderPlan || p.razorpay_order_id !== rec.orderId) throw new Error("Order does not match this account");
  const expected = createHmac("sha256", KEY_SECRET!).update(`${p.razorpay_order_id}|${p.razorpay_payment_id}`).digest();
  const given = Buffer.from(p.razorpay_signature, "hex");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw new Error("Invalid payment signature");

  // Paid: the pass starts after the free trial and after any time already paid for, so nothing is lost.
  const from = Math.max(Date.now(), rec.paidUntil ?? 0, rec.trialStart + TRIAL_MS);
  const paidUntil = addMonths(from, PLANS[rec.orderPlan].months);
  const plan = rec.orderPlan;
  await save(uid, { paidUntil, plan, status: "prepaid" });
  await redis!.hdel(key(uid), ["orderId", "orderPlan", "orderDiscount"]);
  if (rec.orderDiscount) {
    await save(uid, { refUsed: true });
    rec.refUsed = true;
    if (rec.referredBy) await rewardReferrer(rec.referredBy).catch((e) => console.error("referral: reward failed", e));
  }
  return toAccess({ ...rec, paidUntil, plan, status: "prepaid", orderId: undefined, orderPlan: undefined });
}

// ---- Admin ----

export type AdminUser = {
  uid: string;
  email: string | null;
  state: "trial" | "active" | "expired";
  plan: PlanId | "granted" | null;
  trialEndsAt: number;
  paidUntil: number | null;
  status: string | null;
  /** How many separate sign-in records were combined into this row (from before accounts used Google ids). */
  records: number;
};

/** Every person with a billing record, one row per email, newest first (admin only). */
export async function listUsers(): Promise<AdminUser[]> {
  if (!billingEnabled) return [];
  const ids = await redis!.smembers(USERS);
  const rows = await Promise.all(
    ids.map(async (uid) => {
      const raw = await redis!.hgetall(key(uid));
      if (!raw || !raw.trialStart) return null;
      const rec = await load(uid);
      const a = toAccess(rec);
      if (!a.enabled) return null;
      const granted = a.state === "active" && rec.status === "granted";
      return {
        uid,
        email: rec.email ?? null,
        state: a.state,
        plan: granted ? "granted" : a.plan,
        trialEndsAt: a.trialEndsAt,
        paidUntil: a.paidUntil,
        status: a.status,
        records: 1,
      } satisfies AdminUser;
    }),
  );
  return combineByEmail(rows.filter((r): r is AdminUser => r !== null)).sort((x, y) => y.trialEndsAt - x.trialEndsAt);
}

/**
 * One row per person. Before accounts used Google's permanent id, each sign-in made a new record; until that
 * person signs in again (which merges them for good), their records are combined here by email:
 * earliest free-trial end, most paid time, and actions go to the Google-id record when there is one.
 */
function combineByEmail(rows: AdminUser[]): AdminUser[] {
  const groups = new Map<string, AdminUser[]>();
  for (const r of rows) {
    const k = r.email ? r.email.toLowerCase() : `uid:${r.uid}`;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  const now = Date.now();
  return [...groups.values()].map((g) => {
    if (g.length === 1) return g[0];
    const paidMost = g.reduce((a, b) => ((b.state === "active" ? (b.paidUntil ?? 0) : 0) > (a.state === "active" ? (a.paidUntil ?? 0) : 0) ? b : a));
    const main = g.find((r) => r.uid.startsWith("g-")) ?? (paidMost.state === "active" ? paidMost : g[0]);
    const trialEndsAt = Math.min(...g.map((r) => r.trialEndsAt));
    const active = paidMost.state === "active";
    return {
      ...main,
      state: active ? "active" : now < trialEndsAt ? "trial" : "expired",
      plan: active ? paidMost.plan : null,
      paidUntil: active ? paidMost.paidUntil : main.paidUntil,
      status: active ? paidMost.status : main.status,
      // Give/remove free access on the record that holds the paid time, so it is never split.
      uid: active ? paidMost.uid : main.uid,
      trialEndsAt,
      records: g.length,
    };
  });
}

/** Give an account free access for some days, on top of any time it already has (admin only). */
export async function grantDays(uid: string, days: number) {
  const rec = await load(uid);
  const from = Math.max(Date.now(), rec.paidUntil ?? 0);
  const paidUntil = from + days * 24 * 60 * 60 * 1000;
  // Keep a paying plan's label if one is running; otherwise mark the time as a gift.
  const paying = (rec.paidUntil ?? 0) > Date.now() && rec.status !== "granted";
  await save(uid, paying ? { paidUntil } : { paidUntil, status: "granted" });
}

/** End any free access given by an admin (paid time is never touched). */
export async function revokeGrant(uid: string) {
  const rec = await load(uid);
  if (rec.status === "granted") await save(uid, { paidUntil: Date.now(), status: "revoked" });
}

/** Sign-in emails for some accounts (admin only). */
export async function emailsOf(uids: string[]): Promise<Record<string, string | null>> {
  if (!billingEnabled) return {};
  const out: Record<string, string | null> = {};
  await Promise.all(
    uids.map(async (uid) => {
      const e = await redis!.hget(key(uid), "email");
      out[uid] = e ? String(e) : null;
    }),
  );
  return out;
}

// ---- Referrals ----

/** Percent off a referred friend's first plan, and free days for the person who referred them. */
export const REF_PERCENT = 20;
export const REF_REWARD_DAYS = 30;
const REF_MAX_PER_YEAR = 12;
const REF_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I/L

/** ₹ amount in paise after the discount, rounded to whole rupees. */
export const discountedAmount = (paise: number, percent: number) => Math.round((paise / 100) * (1 - percent / 100)) * 100;

/** This account's referral code (created the first time) and how many friends joined and paid. */
export async function getReferral(uid: string) {
  const rec = await load(uid);
  let code = rec.refCode;
  if (!code) {
    for (let i = 0; i < 10 && !code; i++) {
      const c = Array.from({ length: 6 }, () => REF_ALPHABET[Math.floor(Math.random() * REF_ALPHABET.length)]).join("");
      if (!(await redis!.get(`ref:${c}`))) code = c;
    }
    if (!code) throw new Error("Couldn't make a referral code");
    await redis!.set(`ref:${code}`, uid);
    await save(uid, { refCode: code });
  }
  const raw = (await redis!.hgetall(key(uid))) ?? {};
  return { code, joined: Number(raw.refJoined ?? 0), paid: Number(raw.refPaid ?? 0), percent: REF_PERCENT, rewardDays: REF_REWARD_DAYS };
}

/** Has this account ever paid for a plan? (Admin-given free days don't count.) */
function hasBought(rec: BillingRecord) {
  return Boolean(rec.plan || rec.subId || rec.refUsed);
}

/** Tidies what a learner typed ("ab c-12 3" → "ABC123"). */
export const cleanCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "");

/**
 * A learner enters a friend's referral code. Works once per account, before its first purchase.
 * Returns null on success, or a friendly reason it didn't work.
 */
export async function redeemReferral(uid: string, email: string | null | undefined, raw: string): Promise<string | null> {
  if (!billingEnabled) return "Referral codes aren't available right now.";
  const code = cleanCode(raw);
  if (!/^[A-Z0-9]{6}$/.test(code)) return "Referral codes are 6 letters and numbers, like K7MPQ2.";
  const rec = await load(uid);
  const referrer = await redis!.get(`ref:${code}`);
  if (!referrer) return "That code doesn't exist. Check it with your friend and try again.";
  if (rec.referredBy) return rec.referredBy === referrer ? null : "You've already used a friend's code.";
  if (hasBought(rec)) return "Friend codes are for your first plan only.";
  if (referrer === uid || code === rec.refCode) return "That's your own code. Share it with friends instead!";
  const theirEmail = await redis!.hget(key(referrer), "email");
  if (email && theirEmail && String(theirEmail).toLowerCase() === email.toLowerCase()) return "That's your own code. Share it with friends instead!";
  await save(uid, { referredBy: referrer });
  await redis!.hincrby(key(referrer), "refJoined", 1);
  return null;
}

/** Older invite links (ammagpt.com/r/CODE) still work: the code is applied quietly on sign-in. */
export async function applyReferral(uid: string, email: string | null | undefined, code: string) {
  await redeemReferral(uid, email, code);
}

/** A referred friend paid: give the referrer free days (capped per year). */
async function rewardReferrer(referrer: string) {
  const year = new Date().getFullYear();
  const raw = (await redis!.hgetall(key(referrer))) ?? {};
  await redis!.hincrby(key(referrer), "refPaid", 1);
  if (Number(raw[`refRewards${year}`] ?? 0) >= REF_MAX_PER_YEAR) return;
  await redis!.hincrby(key(referrer), `refRewards${year}`, 1);
  await grantDays(referrer, REF_REWARD_DAYS);
}

// ---- Phone verification ----

/**
 * Links a verified mobile number to this account. Each number can belong to one account only,
 * so a family can't restart the free trial with a new Gmail address.
 * Returns null on success, or a friendly reason.
 */
export async function linkPhone(uid: string, email: string | null | undefined, phone: string): Promise<string | null> {
  if (!billingEnabled) return "Phone verification isn't available right now.";
  const rec = await load(uid);
  if (rec.phone === phone) return null;
  const owner = await redis!.get(`phone:${phone}`);
  if (owner && owner !== uid) {
    const ownerEmail = await redis!.hget(key(owner), "email");
    const same = email && ownerEmail && String(ownerEmail).toLowerCase() === email.toLowerCase();
    if (!same) return "This number is already linked to another AmmaGPT account. Sign in with that Google account, or use a different number.";
  }
  if (rec.phone && rec.phone !== phone) await redis!.del(`phone:${rec.phone}`);
  await redis!.set(`phone:${phone}`, uid);
  await save(uid, { phone });
  return null;
}
