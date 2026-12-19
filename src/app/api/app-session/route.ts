import { NextResponse } from "next/server";
import { encode } from "next-auth/jwt";
import { redeemHandoff } from "@/lib/app-handoff";

const MAX_AGE = 30 * 24 * 60 * 60; // Auth.js's default session length

/** Loaded inside the Android app's WebView with the one-time code: signs the WebView in, then opens the app. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const who = await redeemHandoff(url.searchParams.get("code") ?? "", url.searchParams.get("verifier") ?? "");
  const secret = process.env.AUTH_SECRET;
  if (!who || !secret) return NextResponse.redirect(new URL("/sign-in?error=AppSignIn", url));
  const secure = url.protocol === "https:";
  const name = secure ? "__Secure-authjs.session-token" : "authjs.session-token";
  const token = await encode({ token: { sub: who.uid, name: who.name, email: who.email, picture: who.image }, secret, salt: name, maxAge: MAX_AGE });
  const res = NextResponse.redirect(new URL("/learn", url));
  res.cookies.set(name, token, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: MAX_AGE });
  res.headers.set("cache-control", "no-store");
  return res;
}
