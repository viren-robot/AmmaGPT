"use server";
import { AuthError } from "next-auth";
import { signIn, signOut } from "@/auth";

/** Only allow redirects back into this site (no open redirects). */
function safePath(p: unknown) {
  return typeof p === "string" && p.startsWith("/") && !p.startsWith("//") ? p : "/learn";
}

export async function signInWithGoogle(formData: FormData) {
  await signIn("google", { redirectTo: safePath(formData.get("callbackUrl")) });
}

/** Finish a phone sign-in: the browser verified the number with Firebase and passes Firebase's ID token. */
export async function signInWithPhone(idToken: string, callbackUrl: string): Promise<{ error: string } | void> {
  try {
    await signIn("phone", { idToken, redirectTo: safePath(callbackUrl) });
  } catch (e) {
    if (e instanceof AuthError) return { error: "We couldn't confirm that code. Please send a new one and try again." };
    throw e; // the redirect into the app
  }
}

export async function signOutAction() {
  await signOut({ redirectTo: "/" });
}
