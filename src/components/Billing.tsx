"use client";
import { useEffect, useState } from "react";
import { postJSON } from "@/lib/api";
import type { Access } from "@/lib/billing";
import type { SessionUser } from "./LearnApp";
import Logo from "@/components/Logo";

export const PRICE = "₹99/month";

type RazorpayResponse = { razorpay_payment_id: string; razorpay_subscription_id: string; razorpay_signature: string };
type RazorpayCheckout = { open: () => void; on: (event: string, cb: (r: { error?: { description?: string } }) => void) => void };
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayCheckout;
  }
}

function loadCheckout(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Couldn't load the payment window. Check your connection and try again."));
    document.body.appendChild(s);
  });
}

/** Free-day / subscription state for the signed-in learner, plus the Razorpay checkout. */
export function useBilling(initial: Access, user: SessionUser) {
  const [access, setAccess] = useState<Access>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Flip to "expired" the moment the free week ends, without a reload.
  useEffect(() => {
    if (!access.enabled || access.state !== "trial") return;
    const id = setInterval(() => {
      if (Date.now() >= access.trialEndsAt) setAccess({ ...access, state: "expired" });
    }, 30_000);
    return () => clearInterval(id);
  }, [access]);

  const subscribe = async () => {
    setBusy(true);
    setError("");
    try {
      const [{ subscriptionId, keyId }] = await Promise.all([
        postJSON<{ subscriptionId: string; keyId: string }>("/api/billing/subscribe", {}),
        loadCheckout(),
      ]);
      const checkout = new window.Razorpay!({
        key: keyId,
        subscription_id: subscriptionId,
        name: "AmmaGPT",
        description: `Amma Plus · ${PRICE}`,
        prefill: { name: user.name, email: user.email ?? undefined },
        theme: { color: "#c4552d" },
        handler: async (r: RazorpayResponse) => {
          try {
            setAccess(await postJSON<Access>("/api/billing/verify", r));
          } catch (e) {
            setError(e instanceof Error ? e.message : "We couldn't confirm the payment.");
          } finally {
            setBusy(false);
          }
        },
        modal: { ondismiss: () => setBusy(false) },
      });
      checkout.on("payment.failed", (r) => setError(r.error?.description || "The payment didn't go through. Please try again."));
      checkout.open();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
  };

  const cancel = async () => {
    setBusy(true);
    setError("");
    try {
      setAccess(await postJSON<Access>("/api/billing/cancel", {}));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't cancel just now.");
    } finally {
      setBusy(false);
    }
  };

  return { access, busy, error, subscribe, cancel };
}

export type Billing = ReturnType<typeof useBilling>;

const left = (ms: number) => {
  const d = Math.max(0, Math.floor(ms / 86_400_000));
  const h = Math.max(0, Math.floor((ms % 86_400_000) / 3_600_000));
  const m = Math.max(0, Math.floor((ms % 3_600_000) / 60_000));
  if (d > 0) return `${d} day${d === 1 ? "" : "s"} ${h}h`;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
};
const day = (t: number) => new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

function SubscribeButton({ billing, className = "" }: { billing: Billing; className?: string }) {
  return (
    <button
      onClick={billing.subscribe}
      disabled={billing.busy}
      className={`rounded-xl bg-terracotta px-5 py-2.5 font-semibold text-white transition hover:brightness-110 disabled:opacity-60 ${className}`}
    >
      {billing.busy ? "Opening payment…" : `Subscribe · ${PRICE}`}
    </button>
  );
}

/** Thin bar shown during the free week. */
export function TrialBanner({ billing }: { billing: Billing }) {
  const a = billing.access;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  if (!a.enabled || a.state !== "trial") return null;
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-saffron/15 px-4 py-1.5 text-center text-sm">
      <span>🎁 Your free week: <b>{left(a.trialEndsAt - now)}</b> left</span>
      <button onClick={billing.subscribe} disabled={billing.busy} className="font-semibold text-terracotta underline-offset-2 hover:underline">
        Subscribe for {PRICE}
      </button>
      {billing.error && <span className="w-full text-terracotta">{billing.error}</span>}
    </div>
  );
}

/** Shown in place of Learn, Quiz and Flashcards once the free week is over. */
export function Paywall({ billing }: { billing: Billing }) {
  return (
    <div className="mx-auto max-w-lg px-5 py-12 text-center">
      <Logo size={80} className="mx-auto" />
      <h2 className="mt-4 font-serif text-3xl font-semibold">Your free week is over</h2>
      <p className="mt-3 text-muted">
        I hope you enjoyed learning with Amma! Subscribe to keep going. Your notes, progress and settings are all still here.
      </p>
      <div className="mt-6 rounded-3xl border border-line bg-paper p-6 text-left">
        <p className="font-serif text-2xl font-semibold">Amma Plus <span className="text-lg font-normal text-muted">· {PRICE}</span></p>
        <ul className="mt-3 space-y-1.5 text-sm">
          <li>💬 Unlimited chats with Amma, made for you</li>
          <li>📝 Quizzes and 🃏 flashcards on any topic or note</li>
          <li>📒 Amma reads and explains your notes</li>
          <li>🔓 Cancel anytime from Settings</li>
        </ul>
        <SubscribeButton billing={billing} className="mt-5 w-full py-3" />
        <p className="mt-2 text-center text-xs text-muted">
          Pay with UPI, Google Pay, PhonePe, cards or net banking. Renews monthly. By subscribing you agree to our{" "}
          <a href="/terms" target="_blank" className="underline">Terms</a> and <a href="/refunds" target="_blank" className="underline">Refund policy</a>.
        </p>
      </div>
      {billing.error && <p className="mt-4 text-sm text-terracotta">{billing.error}</p>}
      <p className="mt-6 text-sm text-muted">You can still read and write your notes, and see your progress.</p>
    </div>
  );
}

/** Subscription section for Settings. */
export function SubscriptionCard({ billing }: { billing: Billing }) {
  const a = billing.access;
  if (!a.enabled) return null;
  return (
    <section className="space-y-3 rounded-3xl border border-line bg-paper p-6">
      <h2 className="font-serif text-xl font-semibold">Subscription</h2>
      {a.state === "active" ? (
        <>
          <p className="text-sm">
            <b className="text-leaf">Amma Plus is active</b> · {PRICE}
            <br />
            <span className="text-muted">
              {a.cancelling
                ? `Renewal is cancelled. You can keep learning until ${day(a.paidUntil ?? 0)}.`
                : `Renews automatically. Paid until about ${day(a.paidUntil ?? 0)}.`}
            </span>
          </p>
          {!a.cancelling && (
            <button
              onClick={() => confirm("Stop your subscription from renewing? You keep access until the end of the month you've paid for.") && billing.cancel()}
              disabled={billing.busy}
              className="rounded-xl border border-line px-4 py-2 text-sm font-semibold text-terracotta hover:border-terracotta"
            >
              Cancel subscription
            </button>
          )}
          {a.cancelling && <SubscribeButton billing={billing} />}
        </>
      ) : a.state === "trial" ? (
        <>
          <p className="text-sm text-muted">You&apos;re on your free week, until {new Date(a.trialEndsAt).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}. After that, Amma Plus is {PRICE}.</p>
          <SubscribeButton billing={billing} />
        </>
      ) : (
        <>
          <p className="text-sm text-muted">Your free week is over. Subscribe to keep learning with Amma.</p>
          <SubscribeButton billing={billing} />
        </>
      )}
      {billing.error && <p className="text-sm text-terracotta">{billing.error}</p>}
    </section>
  );
}
