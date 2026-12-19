"use server";
import { headers } from "next/headers";
import { AuthError } from "next-auth";
import { signIn, signOut } from "@/auth";
import { normalizeEmail, sendLoginCode } from "@/lib/email-login";

/** Only allow redirects back into this site (no open redirects). */
function safePath(p: unknown) {
  return typeof p === "string" && p.startsWith("/") && !p.startsWith("//") && !p.startsWith("/\\") ? p : "/learn";
}

export async function signInWithGoogle(formData: FormData) {
  await signIn("google", { redirectTo: safePath(formData.get("callbackUrl")) });
}

export async function signOutAction() {
  await signOut({ redirectTo: "/" });
}

export type EmailLoginState = { step: "email" | "code"; email?: string; error?: string; sent?: boolean };

/** Step 1 sends a code to the email; step 2 checks it and signs in. */
export async function emailLogin(prev: EmailLoginState, formData: FormData): Promise<EmailLoginState> {
  const email = normalizeEmail(formData.get("email"));
  if (!email) return { step: "email", error: "Please enter a valid email address." };
  if (formData.get("intent") !== "verify") {
    const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const error = await sendLoginCode(email, ip);
    return error ? { step: prev.step === "code" ? "code" : "email", email, error } : { step: "code", email, sent: true };
  }
  try {
    await signIn("email-code", {
      email,
      code: String(formData.get("code") ?? ""),
      redirectTo: safePath(formData.get("callbackUrl")),
    });
  } catch (e) {
    if (e instanceof AuthError) return { step: "code", email, error: "That code isn't right or has expired. Check the email, or send a new code." };
    throw e; // the successful sign-in redirect
  }
  return { step: "code", email };
}
