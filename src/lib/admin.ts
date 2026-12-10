import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redisEnabled, store } from "./redis";

/*
 * Admin access needs two things at once:
 *   1. signing in with a Google account listed in ADMIN_EMAILS, and
 *   2. entering the secret ADMIN_PASSCODE.
 * A correct passcode sets a signed, HttpOnly cookie for 12 hours. Wrong passcodes are rate-limited.
 * With either env var missing, there is no admin area at all.
 */

const ADMIN_EMAILS = (process.env.ADMIN_EMAILS ?? "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);
const PASSCODE = process.env.ADMIN_PASSCODE ?? "";
const SECRET = process.env.AUTH_SECRET ?? "";

export const adminConfigured = ADMIN_EMAILS.length > 0 && PASSCODE.length >= 8 && SECRET.length > 0;

export const isAdminEmail = (email?: string | null) => adminConfigured && !!email && ADMIN_EMAILS.includes(email.toLowerCase());

const COOKIE = "amma_admin";
const TTL_S = 12 * 60 * 60;
const MAX_TRIES = 5;
const LOCK_S = 15 * 60;

const sign = (payload: string) => createHmac("sha256", SECRET).update(`admin:${payload}`).digest("hex");

function safeEqual(a: string, b: string) {
  const x = createHmac("sha256", "cmp").update(a).digest();
  const y = createHmac("sha256", "cmp").update(b).digest();
  return timingSafeEqual(x, y);
}

/** True when this signed-in user has unlocked the admin area with the passcode. */
export async function hasAdminCookie(uid: string): Promise<boolean> {
  if (!adminConfigured) return false;
  const v = (await cookies()).get(COOKIE)?.value;
  if (!v) return false;
  const [id, exp, mac] = v.split(".");
  if (id !== uid || !exp || !mac || Number(exp) < Date.now() / 1000) return false;
  return safeEqual(mac, sign(`${id}.${exp}`));
}

/** Checks the passcode (rate-limited per account) and, if right, sets the admin cookie. */
export async function unlockAdmin(uid: string, email: string | null | undefined, passcode: string): Promise<"ok" | "wrong" | "locked" | "denied"> {
  if (!isAdminEmail(email)) return "denied";
  const triesKey = `admin:tries:${uid}`;
  if (redisEnabled) {
    const tries = await store.incr(triesKey);
    if (tries === 1) await store.expire(triesKey, LOCK_S);
    if (tries > MAX_TRIES) return "locked";
  }
  if (!safeEqual(passcode, PASSCODE)) return "wrong";
  if (redisEnabled) await store.del(triesKey);
  const exp = Math.floor(Date.now() / 1000) + TTL_S;
  (await cookies()).set(COOKIE, `${uid}.${exp}.${sign(`${uid}.${exp}`)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/admin",
    maxAge: TTL_S,
  });
  return "ok";
}

export async function lockAdmin() {
  (await cookies()).set(COOKIE, "", { path: "/admin", maxAge: 0 });
}
