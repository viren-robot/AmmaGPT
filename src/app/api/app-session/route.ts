import { NextResponse } from "next/server";
import { encode } from "next-auth/jwt";
import { redeemHandoff, type Handoff } from "@/lib/app-handoff";
import { markAppInstalled } from "@/lib/billing";

const MAX_AGE = 30 * 24 * 60 * 60; // Auth.js's default session length

/** Signs the Android app's WebView in as this account and opens the app. */
async function signInApp(req: Request, who: Handoff | null) {
  const url = new URL(req.url);
  const secret = process.env.AUTH_SECRET;
  if (!who || !secret) return NextResponse.redirect(new URL("/sign-in?error=AppSignIn", url), 303);
  // Signing in through the app unlocks the app price (₹1 off every month).
  await markAppInstalled(who.uid).catch((e) => console.error("billing: couldn't mark app install", e));
  const secure = url.protocol === "https:";
  const name = secure ? "__Secure-authjs.session-token" : "authjs.session-token";
  const token = await encode({ token: { sub: who.uid, name: who.name, email: who.email, picture: who.image }, secret, salt: name, maxAge: MAX_AGE });
  const res = NextResponse.redirect(new URL("/learn", url), 303);
  res.cookies.set(name, token, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: MAX_AGE });
  res.headers.set("cache-control", "no-store");
  return res;
}

/** Fallback: back from Google sign-in in Chrome with a one-time code. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  return signInApp(req, await redeemHandoff(url.searchParams.get("code") ?? "", url.searchParams.get("verifier") ?? ""));
}

/**
 * Native Google sign-in in the app (Android Credential Manager): the app posts the Google ID token it got.
 * Google checks the token; we accept it only if it was issued for AmmaGPT's Google client, recently.
 */
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const idToken = String(form?.get("id_token") ?? "");
  return signInApp(req, await verifyGoogleIdToken(idToken));
}

async function verifyGoogleIdToken(idToken: string): Promise<Handoff | null> {
  const clientId = process.env.AUTH_GOOGLE_ID;
  if (!clientId || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(idToken)) return null;
  const r = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`, { cache: "no-store" }).catch(() => null);
  if (!r?.ok) return null;
  const t = (await r.json()) as { aud?: string; iss?: string; sub?: string; exp?: string; email?: string; email_verified?: string; name?: string; picture?: string };
  const fresh = Number(t.exp) * 1000 > Date.now();
  const issuer = t.iss === "accounts.google.com" || t.iss === "https://accounts.google.com";
  if (t.aud !== clientId || !issuer || !fresh || !t.sub) return null;
  return { uid: `g-${t.sub}`, name: t.name ?? null, email: t.email_verified === "true" ? (t.email ?? null) : null, image: t.picture ?? null };
}
