import { createRemoteJWKSet, jwtVerify } from "jose";

/*
 * Phone verification with Firebase Authentication (SMS one-time code).
 * The browser signs in to Firebase with the phone number and code, then sends us Firebase's ID token.
 * We check that token against Google's public keys, so no Firebase secret is needed on the server.
 */
const PROJECT = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
export const phoneConfigured = Boolean(PROJECT && process.env.NEXT_PUBLIC_FIREBASE_API_KEY);

// FIREBASE_JWKS_URL only exists so tests can stand in for Google; leave it unset in production.
const KEYS = createRemoteJWKSet(
  new URL(process.env.FIREBASE_JWKS_URL ?? "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"),
);

/** Returns the verified phone number (E.164, e.g. +919876543210) from a fresh Firebase ID token. */
export async function verifiedPhone(idToken: string): Promise<string> {
  const { payload } = await jwtVerify(idToken, KEYS, { issuer: `https://securetoken.google.com/${PROJECT}`, audience: PROJECT });
  const phone = payload.phone_number;
  if (typeof phone !== "string" || !/^\+\d{8,15}$/.test(phone)) throw new Error("This sign-in has no phone number.");
  const authTime = Number(payload.auth_time ?? 0) * 1000;
  if (Date.now() - authTime > 10 * 60 * 1000) throw new Error("This code is too old. Please send a new one.");
  return phone;
}

/** "+919876543210" → "+91 98•••••210", for showing a number without revealing it. */
export const maskPhone = (p: string) => (p.length > 8 ? `${p.slice(0, 3)} ${p.slice(3, 5)}•••••${p.slice(-3)}` : p);
