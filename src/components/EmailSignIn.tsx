"use client";
import { useActionState, useState } from "react";
import { emailLogin, type EmailLoginState } from "@/app/actions";

/** "Continue with email": enter an email, get a 6-digit code, type it in. */
export default function EmailSignIn({ callbackUrl }: { callbackUrl: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<EmailLoginState, FormData>(emailLogin, { step: "email" });

  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center justify-center gap-3 rounded-xl border border-line bg-white px-4 py-3 font-semibold transition hover:border-saffron hover:shadow-sm"
      >
        <span aria-hidden="true">✉️</span>
        Continue with email
      </button>
    );

  const onCode = state.step === "code" && state.email;
  return (
    <form action={action} className="space-y-3 text-left">
      <input type="hidden" name="callbackUrl" value={callbackUrl} />
      {!onCode ? (
        <>
          <label htmlFor="login-email" className="block text-sm font-semibold">Your email</label>
          <input
            id="login-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            autoFocus
            defaultValue={state.email}
            placeholder="name@example.com"
            className="w-full rounded-xl border border-line bg-white px-4 py-3 text-base outline-none focus:border-saffron"
          />
          <button disabled={pending} className="w-full rounded-xl bg-saffron px-4 py-3 font-semibold text-white transition hover:opacity-90 disabled:opacity-60">
            {pending ? "Sending…" : "Send me a code"}
          </button>
        </>
      ) : (
        <>
          <input type="hidden" name="email" value={state.email} />
          <p className="text-sm text-muted">
            {state.sent ? "We sent a 6-digit code to " : "Enter the code sent to "}
            <b className="text-ink">{state.email}</b>. Check your spam folder if you don&apos;t see it.
          </p>
          <label htmlFor="login-code" className="block text-sm font-semibold">Code</label>
          <input
            id="login-code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            maxLength={6}
            required
            autoFocus
            placeholder="123456"
            className="w-full rounded-xl border border-line bg-white px-4 py-3 text-center text-2xl tracking-[0.4em] outline-none focus:border-saffron"
          />
          <button name="intent" value="verify" disabled={pending} className="w-full rounded-xl bg-saffron px-4 py-3 font-semibold text-white transition hover:opacity-90 disabled:opacity-60">
            {pending ? "Checking…" : "Sign in"}
          </button>
          <button name="intent" value="resend" formNoValidate disabled={pending} className="w-full text-sm text-muted underline">
            Send a new code
          </button>
        </>
      )}
      {state.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{state.error}</p>}
      <button type="button" onClick={() => setOpen(false)} className="w-full text-sm text-muted underline">
        Back
      </button>
    </form>
  );
}
