"use client";
import { useEffect, useRef, useState } from "react";
import type { ConfirmationResult } from "firebase/auth";
import { signInWithPhone } from "@/app/actions";

const CONFIG = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

/** Firebase is loaded only on this screen, so the rest of the app stays light. */
async function firebaseAuth() {
  const [{ initializeApp, getApps }, auth] = await Promise.all([import("firebase/app"), import("firebase/auth")]);
  const app = getApps()[0] ?? initializeApp(CONFIG);
  return { auth: auth.getAuth(app), lib: auth };
}

/** Plain-language messages for Firebase's error codes. */
function explain(e: unknown) {
  const code = (e as { code?: string })?.code ?? "";
  if (code.includes("invalid-phone-number")) return "That doesn't look like a valid mobile number. Check it and try again.";
  if (code.includes("invalid-verification-code")) return "That code isn't right. Check the SMS and try again.";
  if (code.includes("code-expired")) return "That code has expired. Tap “Send a new code”.";
  if (code.includes("too-many-requests") || code.includes("quota-exceeded")) return "Too many tries. Please wait a few minutes and try again.";
  if (code.includes("captcha")) return "We couldn't check that you're not a robot. Refresh the page and try again.";
  if (code.includes("network")) return "No internet connection. Check your connection and try again.";
  return e instanceof Error && !code ? e.message : "Something went wrong sending the code. Please try again.";
}

/** Sign in with a mobile number: Firebase sends a 6-digit SMS code; the number becomes the AmmaGPT account. */
export default function PhoneSignIn({ callbackUrl }: { callbackUrl: string }) {
  const [open, setOpen] = useState(false);
  const [digits, setDigits] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"number" | "code">("number");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [wait, setWait] = useState(0);
  const confirmation = useRef<ConfirmationResult | null>(null);
  const verifier = useRef<{ clear: () => void } | null>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);
  useEffect(() => () => verifier.current?.clear(), []);

  // Indian numbers by default; a number typed with + is used as-is.
  const phone = digits.startsWith("+") ? digits.replace(/[^\d+]/g, "") : `+91${digits.replace(/\D/g, "")}`;
  const valid = /^\+\d{10,15}$/.test(phone) && (digits.startsWith("+") || digits.replace(/\D/g, "").length === 10);

  const send = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setErr("");
    try {
      const { auth, lib } = await firebaseAuth();
      verifier.current?.clear();
      const v = new lib.RecaptchaVerifier(auth, "phone-recaptcha", { size: "invisible" });
      verifier.current = v;
      confirmation.current = await lib.signInWithPhoneNumber(auth, phone, v);
      setStep("code");
      setCode("");
      setWait(30);
    } catch (e) {
      console.error(e);
      setErr(explain(e));
    } finally {
      setBusy(false);
    }
  };

  const confirm = async (value = code) => {
    if (value.length !== 6 || busy || !confirmation.current) return;
    setBusy(true);
    setErr("");
    try {
      const cred = await confirmation.current.confirm(value);
      const token = await cred.user.getIdToken();
      const { auth } = await firebaseAuth();
      await auth.signOut(); // AmmaGPT keeps its own session; the Firebase one isn't needed.
      const res = await signInWithPhone(token, callbackUrl); // redirects into the app on success
      if (res?.error) throw new Error(res.error);
    } catch (e) {
      console.error(e);
      setErr(explain(e));
      setBusy(false);
    }
  };

  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center justify-center gap-3 rounded-xl border border-line bg-white px-4 py-3 font-semibold transition hover:border-saffron hover:shadow-sm active:scale-[0.98]"
      >
        <span aria-hidden className="text-lg">📱</span>
        Continue with mobile number
      </button>
    );

  return (
    <div className="text-left">
      <div>
        {step === "number" ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send();
            }}
          >
            <label htmlFor="phone" className="block text-sm font-semibold">Mobile number</label>
            <div className="mt-1.5 flex overflow-hidden rounded-xl border border-line bg-cream focus-within:border-saffron">
              {!digits.startsWith("+") && <span className="flex items-center border-r border-line px-3 font-semibold text-muted">+91</span>}
              <input
                id="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                autoFocus
                value={digits}
                onChange={(e) => (setDigits(e.target.value.slice(0, 16)), setErr(""))}
                placeholder="98765 43210"
                className="min-w-0 flex-1 bg-transparent px-3 py-3 text-lg tracking-wide outline-none"
              />
            </div>
            <p className="mt-1.5 text-xs text-muted">Outside India? Type the full number starting with + and the country code.</p>
            <button
              id="send-code"
              disabled={!valid || busy}
              className="mt-4 w-full rounded-xl bg-terracotta py-3.5 font-semibold text-white transition active:scale-[0.98] disabled:opacity-50"
            >
              {busy ? "Sending…" : "Send code"}
            </button>
          </form>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              confirm();
            }}
          >
            <label htmlFor="otp" className="block text-sm font-semibold">
              Enter the 6-digit code sent to <span className="whitespace-nowrap">{phone}</span>
            </label>
            <input
              id="otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              value={code}
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, "").slice(0, 6);
                setCode(v);
                setErr("");
                if (v.length === 6) confirm(v); // submit as soon as the code is complete (incl. SMS autofill)
              }}
              placeholder="••••••"
              className="mt-1.5 w-full rounded-xl border border-line bg-cream px-3 py-3 text-center font-mono text-2xl tracking-[0.5em] outline-none focus:border-saffron"
            />
            <button
              disabled={code.length !== 6 || busy}
              className="mt-4 w-full rounded-xl bg-terracotta py-3.5 font-semibold text-white transition active:scale-[0.98] disabled:opacity-50"
            >
              {busy ? "Checking…" : "Verify"}
            </button>
            <div className="mt-3 flex justify-between text-sm">
              <button type="button" onClick={() => (setStep("number"), setErr(""))} className="font-semibold text-muted hover:text-ink">
                ← Change number
              </button>
              <button type="button" disabled={wait > 0 || busy} onClick={send} className="font-semibold text-terracotta disabled:text-muted">
                {wait > 0 ? `Send a new code in ${wait}s` : "Send a new code"}
              </button>
            </div>
          </form>
        )}
        {err && <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert">{err}</p>}
      </div>
      <div id="phone-recaptcha" />
      <p className="mt-3 text-xs text-muted">We&apos;ll send a 6-digit code by SMS (sent by Google Firebase). Your number is your account: we never share it or send marketing messages.</p>
      <button type="button" onClick={() => (setOpen(false), setStep("number"), setErr(""))} className="mt-2 text-sm font-semibold text-muted hover:text-ink">
        ← Other ways to sign in
      </button>
    </div>
  );
}
