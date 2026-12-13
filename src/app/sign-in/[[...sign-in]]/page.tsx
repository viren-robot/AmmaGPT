import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { signInWithGoogle } from "@/app/actions";
import { auth } from "@/auth";
import AuthShell from "@/components/AuthShell";
import { authEnabled, phoneSignInEnabled } from "@/lib/auth-config";
import PhoneSignIn from "@/components/PhoneSignIn";
import Link from "next/link";

const ERRORS: Record<string, string> = {
  AccessDenied: "Google sign-in was cancelled or not allowed.",
  Configuration: "Sign-in isn't configured correctly yet. Please try again later.",
};

async function SignInCard({ searchParams }: { searchParams: PageProps<"/sign-in/[[...sign-in]]">["searchParams"] }) {
  if (!authEnabled) redirect("/?setup=1");
  await connection(); // per-request: reading the session cookie
  if ((await auth())?.user) redirect("/learn");
  const { callbackUrl, error } = await searchParams;
  const message = typeof error === "string" ? (ERRORS[error] ?? "Something went wrong signing in. Please try again.") : null;

  return (
    <div className="w-full max-w-sm rounded-3xl border border-line bg-paper p-8 text-center shadow-sm">
      <h2 className="font-serif text-3xl font-semibold">Welcome to AmmaGPT</h2>
      <p className="mt-2 text-muted">Sign in to start learning, or to pick up where you left off.</p>
      {message && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{message}</p>}
      <form action={signInWithGoogle} className="mt-6">
        <input type="hidden" name="callbackUrl" value={typeof callbackUrl === "string" ? callbackUrl : "/learn"} />
        <button className="flex w-full items-center justify-center gap-3 rounded-xl border border-line bg-white px-4 py-3 font-semibold transition hover:border-saffron hover:shadow-sm">
          <GoogleLogo />
          Continue with Google
        </button>
      </form>
      {phoneSignInEnabled && (
        <>
          <div className="my-4 flex items-center gap-3 text-xs text-muted">
            <span className="h-px flex-1 bg-line" />
            or
            <span className="h-px flex-1 bg-line" />
          </div>
          <PhoneSignIn callbackUrl={typeof callbackUrl === "string" && callbackUrl.startsWith("/") ? callbackUrl : "/learn"} />
        </>
      )}
      <p className="mt-6 text-xs text-muted">New here? Signing in creates your free account. With Google we use only your name, email and photo; with a mobile number, only the number. By continuing you agree to our{" "}
        <Link href="/terms" className="underline">Terms</Link> and <Link href="/privacy" className="underline">Privacy policy</Link>.
      </p>
    </div>
  );
}

export default function Page({ searchParams }: PageProps<"/sign-in/[[...sign-in]]">) {
  return (
    <AuthShell>
      <Suspense fallback={<div className="h-80 w-full max-w-sm rounded-3xl border border-line bg-paper" />}>
        <SignInCard searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

function GoogleLogo() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
