import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { redisEnabled, store } from "./redis";

/*
 * Sign in with a one-time code sent by email (no password, no SMS cost).
 * Codes are 6 digits, valid for 10 minutes, at most 5 guesses, and only a hash is stored.
 * Emails are sent with Resend (https://resend.com): set RESEND_API_KEY, and EMAIL_FROM once the domain is verified there.
 */

export const emailLoginEnabled = Boolean(process.env.RESEND_API_KEY && redisEnabled && process.env.AUTH_SECRET);

const CODE_TTL = 10 * 60; // seconds
const MAX_TRIES = 5;
const FROM = process.env.EMAIL_FROM || "AmmaGPT <login@ammagpt.com>";

export function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const e = raw.trim().toLowerCase();
  return e.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) ? e : null;
}

const digest = (email: string, code: string) =>
  createHash("sha256").update(`${process.env.AUTH_SECRET}|${email}|${code}`).digest();

/** Counts an event in a time window; true while under the limit. */
async function underLimit(key: string, max: number, windowSec: number) {
  const n = await store.incr(key);
  if (n === 1) await store.expire(key, windowSec);
  return n <= max;
}

/** Creates a code and emails it. Returns an error message for the learner, or null when sent. */
export async function sendLoginCode(email: string, ip: string): Promise<string | null> {
  if (!emailLoginEnabled) return "Email sign-in isn't available right now. Please use Google.";
  if (!(await underLimit(`login-wait:${email}`, 1, 60))) return "We just sent a code. Please wait a minute before asking for another.";
  if (!(await underLimit(`login-sends:${email}`, 5, 3600))) return "Too many codes for this email. Please try again in an hour.";
  if (!(await underLimit(`login-ip:${ip}`, 20, 3600))) return "Too many sign-in attempts. Please try again later.";

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await store.set(`login-code:${email}`, JSON.stringify({ h: digest(email, code).toString("hex"), tries: 0 }));
  await store.expire(`login-code:${email}`, CODE_TTL);

  const res = await fetch(process.env.RESEND_API_URL || "https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: FROM,
      to: [email],
      subject: `${code} is your AmmaGPT sign-in code`,
      text: `Your AmmaGPT sign-in code is ${code}\n\nIt works for 10 minutes. If you didn't ask for it, you can ignore this email.\n\nAmmaGPT · https://ammagpt.com`,
      html: `<div style="font-family:Arial,sans-serif;max-width:420px;margin:auto;padding:24px;color:#2b2118">
        <p style="font-size:18px;margin:0 0 12px">🪔 <b>AmmaGPT</b></p>
        <p>Your sign-in code is:</p>
        <p style="font-size:34px;letter-spacing:8px;font-weight:bold;margin:8px 0 16px">${code}</p>
        <p style="color:#6b5d50;font-size:14px">It works for 10 minutes. If you didn't ask for it, you can ignore this email.</p></div>`,
    }),
  }).catch(() => null);
  if (!res?.ok) {
    console.error("email-login: send failed", res?.status, await res?.text().catch(() => ""));
    await store.del(`login-code:${email}`);
    return "We couldn't send the email just now. Please check the address and try again.";
  }
  return null;
}

/** Checks a code. The code is used up when it matches, and after too many wrong guesses. */
export async function checkLoginCode(email: string, code: string): Promise<boolean> {
  if (!emailLoginEnabled || !/^\d{6}$/.test(code)) return false;
  const k = `login-code:${email}`;
  const raw = await store.get(k);
  if (!raw) return false;
  let rec: { h: string; tries: number };
  try {
    rec = JSON.parse(raw);
  } catch {
    return false;
  }
  const want = Buffer.from(rec.h, "hex");
  const got = digest(email, code);
  if (want.length === got.length && timingSafeEqual(want, got)) {
    await store.del(k);
    return true;
  }
  if (rec.tries + 1 >= MAX_TRIES) await store.del(k);
  else {
    await store.set(k, JSON.stringify({ ...rec, tries: rec.tries + 1 }));
    await store.expire(k, CODE_TTL);
  }
  return false;
}

/**
 * The account for an email. Someone who already signed in with Google using this same email gets that same
 * account (Google has already confirmed the email), so plan, notes and chats carry over. Otherwise "e-<hash>".
 */
export async function accountForEmail(email: string): Promise<string> {
  const idx = `email-uid:${email}`;
  const known = await store.get(idx);
  if (known) return known;
  let uid = `e-${createHash("sha256").update(email).digest("hex").slice(0, 32)}`;
  for (const id of await store.smembers("billing:users")) {
    if (!id.startsWith("g-")) continue;
    const e = await store.hget(`billing:${id}`, "email");
    if (e && String(e).toLowerCase() === email) {
      uid = id;
      break;
    }
  }
  await store.set(idx, uid);
  return uid;
}
