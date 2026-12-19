import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { redisEnabled, store } from "@/lib/redis";

/*
 * Signing in from the Android app. Google blocks its sign-in page inside app WebViews, so the app opens
 * /app-login in Chrome. After Google sign-in there, we hand the session back to the app with a one-time code
 * that works for two minutes, once, and only together with the secret the app picked before it started
 * (the same idea as OAuth PKCE): another app that catches the code can't use it.
 */
export type Handoff = { uid: string; name: string | null; email: string | null; image: string | null };

const key = (code: string) => `app-handoff:${code}`;
const B64 = /^[A-Za-z0-9_-]{43}$/;
export const validChallenge = (c: string | null): c is string => Boolean(c && B64.test(c));
const challengeOf = (verifier: string) => createHash("sha256").update(verifier).digest("base64url");

export async function createHandoff(who: Handoff, challenge: string): Promise<string | null> {
  if (!redisEnabled || !validChallenge(challenge)) return null;
  const code = randomBytes(32).toString("base64url");
  await store.set(key(code), JSON.stringify({ ...who, challenge }));
  await store.expire(key(code), 120);
  return code;
}

export async function redeemHandoff(code: string, verifier: string): Promise<Handoff | null> {
  if (!redisEnabled || !B64.test(code) || !/^[A-Za-z0-9_-]{43,128}$/.test(verifier)) return null;
  const raw = await store.get(key(code));
  if (!raw) return null;
  await store.del(key(code)); // single use, even if the secret is wrong
  const rec = JSON.parse(raw) as Handoff & { challenge: string };
  const a = Buffer.from(challengeOf(verifier));
  const b = Buffer.from(rec.challenge);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return { uid: rec.uid, name: rec.name, email: rec.email, image: rec.image };
}
