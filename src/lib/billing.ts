import { createHmac, timingSafeEqual } from "node:crypto";
import { Redis } from "@upstash/redis";
import { createClient } from "redis";

/*
 * Free day, then ₹99/month via Razorpay Subscriptions.
 * Each learner's billing record lives in Redis under `billing:<userId>`.
 * Billing switches on only when Razorpay and Redis are both configured; until then AmmaGPT is free.
 */

// Either a Redis connection URL (redis://… — what Vercel's Redis integration adds) or Upstash's REST URL + token.
const REDIS_TCP_URL = process.env.KV_REDIS_URL || process.env.REDIS_URL || process.env.KV_URL;
const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const hasRedis = Boolean(REDIS_TCP_URL || (REDIS_URL && REDIS_TOKEN));
const KEY_ID = process.env.RAZORPAY_KEY_ID;
const KEY_SECRET = process.env.RAZORPAY_KEY_SECRET;
const PLAN_ID = process.env.RAZORPAY_PLAN_ID;

export const billingEnabled = Boolean(hasRedis && KEY_ID && KEY_SECRET && PLAN_ID);
export const TRIAL_MS = 24 * 60 * 60 * 1000;
const GRACE_MS = 24 * 60 * 60 * 1000; // a renewal charge can land a little after the period ends
const RECHECK_MS = 5 * 60 * 1000;

/** The three hash commands billing needs, over whichever Redis is configured. */
type Store = {
  hsetnx: (key: string, field: string, value: string) => Promise<unknown>;
  hgetall: (key: string) => Promise<Record<string, unknown> | null>;
  hset: (key: string, values: Record<string, string>) => Promise<unknown>;
};

// Reuse one TCP connection per server instance (Fluid Compute keeps instances warm).
const connectTcp = () =>
  createClient({ url: REDIS_TCP_URL })
    .on("error", (e) => console.error("redis:", e))
    .connect();
type TcpClient = Awaited<ReturnType<typeof connectTcp>>;
const g = globalThis as unknown as { __ammaRedis?: Promise<TcpClient> };
function tcp(): Promise<TcpClient> {
  if (!g.__ammaRedis)
    g.__ammaRedis = connectTcp().catch((e) => {
      g.__ammaRedis = undefined; // retry on the next request
      throw e;
    });
  return g.__ammaRedis;
}

function makeStore(): Store | null {
  if (!billingEnabled) return null;
  if (REDIS_TCP_URL)
    return {
      hsetnx: async (k, f, v) => (await tcp()).hSetNX(k, f, v),
      hgetall: async (k) => (await tcp()).hGetAll(k),
      hset: async (k, v) => (await tcp()).hSet(k, v),
    };
  const r = new Redis({ url: REDIS_URL!, token: REDIS_TOKEN! });
  return {
    hsetnx: (k, f, v) => r.hsetnx(k, f, v),
    hgetall: (k) => r.hgetall<Record<string, unknown>>(k),
    hset: (k, v) => r.hset(k, v),
  };
}

const redis = makeStore();

type BillingRecord = { trialStart: number; subId?: string; paidUntil?: number; status?: string; checkedAt?: number };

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
    };

const key = (uid: string) => `billing:${uid}`;

async function load(uid: string): Promise<BillingRecord> {
  // The first time we see a learner, their free day starts.
  await redis!.hsetnx(key(uid), "trialStart", String(Date.now()));
  const rec = (await redis!.hgetall(key(uid))) ?? {};
  const num = (v: unknown) => (v == null || v === "" ? undefined : Number(v));
  return {
    trialStart: num(rec.trialStart) ?? Date.now(),
    subId: rec.subId ? String(rec.subId) : undefined,
    paidUntil: num(rec.paidUntil),
    status: rec.status ? String(rec.status) : undefined,
    checkedAt: num(rec.checkedAt),
  };
}

async function save(uid: string, patch: Partial<BillingRecord>) {
  const clean = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)]));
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
  return {
    enabled: true,
    state: paid ? "active" : now < trialEndsAt ? "trial" : "expired",
    trialEndsAt,
    paidUntil: rec.paidUntil ?? null,
    status: rec.status ?? null,
    cancelling: rec.status === "cancelled" || rec.status === "completed",
  };
}

/** Where this learner stands: free day, paid, or needs to subscribe. Fails open if billing storage is down. */
export async function getAccess(uid: string): Promise<Access> {
  if (!billingEnabled) return { enabled: false };
  try {
    let rec = await load(uid);
    const lapsed = (rec.paidUntil ?? 0) <= Date.now();
    const stale = !rec.checkedAt || Date.now() - rec.checkedAt > RECHECK_MS;
    if (rec.subId && lapsed && stale) rec = await sync(uid, rec).catch((e) => (console.error(e), rec));
    return toAccess(rec);
  } catch (e) {
    console.error("billing: getAccess failed", e);
    return { enabled: false };
  }
}

/** For the AI routes: a 402 response when the free day is over and there's no subscription. */
export async function paywall(uid: string): Promise<Response | null> {
  const a = await getAccess(uid);
  if (a.enabled && a.state === "expired")
    return Response.json(
      { error: "Your free day is over. Subscribe for ₹99/month to keep learning with Amma.", code: "payment_required" },
      { status: 402 },
    );
  return null;
}

/** Start a ₹99/month subscription for checkout. */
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
  await save(uid, { paidUntil: Math.max(provisional, rec.paidUntil ?? 0), status: "active" });
  const synced = await sync(uid, { ...rec, paidUntil: Math.max(provisional, rec.paidUntil ?? 0) }).catch(() => null);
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
