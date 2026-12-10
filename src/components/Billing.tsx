"use client";
import { useEffect, useState } from "react";
import { postJSON } from "@/lib/api";
import type { Access } from "@/lib/billing";
import { PLAN_ORDER, PLANS, type PlanId } from "@/lib/plans";
import type { SessionUser } from "./LearnApp";
import Logo from "@/components/Logo";

export const PRICE = "₹99/month";
export const PRICE_LINE = "₹99/month · ₹499 for 6 months · ₹899 a year";

type RazorpayResponse = { razorpay_payment_id: string; razorpay_signature: string; razorpay_subscription_id?: string; razorpay_order_id?: string };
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

/** Free-week / plan state for the signed-in learner, plus the Razorpay checkout. */
export function useBilling(initial: Access, user: SessionUser) {
  const [access, setAccess] = useState<Access>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [plansOpen, setPlansOpen] = useState(false);

  // Flip to "expired" the moment the free week ends, without a reload.
  useEffect(() => {
    if (!access.enabled || access.state !== "trial") return;
    const id = setInterval(() => {
      if (Date.now() >= access.trialEndsAt) setAccess({ ...access, state: "expired" });
    }, 30_000);
    return () => clearInterval(id);
  }, [access]);

  /** Opens Razorpay for the chosen plan: a subscription for monthly, a one-time order for 6 months / 1 year. */
  const buy = async (plan: PlanId) => {
    setBusy(true);
    setError("");
    try {
      const p = PLANS[plan];
      const [created] = await Promise.all([
        plan === "monthly"
          ? postJSON<{ subscriptionId: string; keyId: string }>("/api/billing/subscribe", {})
          : postJSON<{ orderId: string; amount: number; currency: string; keyId: string }>("/api/billing/order", { plan }),
        loadCheckout(),
      ]);
      const target =
        "subscriptionId" in created
          ? { subscription_id: created.subscriptionId }
          : { order_id: created.orderId, amount: created.amount, currency: created.currency };
      const checkout = new window.Razorpay!({
        key: created.keyId,
        ...target,
        name: "AmmaGPT",
        description: plan === "monthly" ? "Amma Plus · ₹99/month" : `Amma Plus · ${p.label} (${p.price}, one-time)`,
        prefill: { name: user.name, email: user.email ?? undefined },
        theme: { color: "#c4552d" },
        handler: async (r: RazorpayResponse) => {
          try {
            setAccess(await postJSON<Access>(plan === "monthly" ? "/api/billing/verify" : "/api/billing/verify-order", r));
            setPlansOpen(false);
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

  return { access, busy, error, buy, cancel, plansOpen, openPlans: () => setPlansOpen(true), closePlans: () => setPlansOpen(false) };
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

/** The three plans side by side; the learner picks one and pays. */
export function PlanPicker({ billing }: { billing: Billing }) {
  const a = billing.access;
  const monthlyRunning = a.enabled && a.monthlyActive;
  const [pick, setPick] = useState<PlanId>(monthlyRunning ? "monthly" : "year");
  const p = PLANS[pick];
  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-3">
        {PLAN_ORDER.map((id) => {
          const plan = PLANS[id];
          const off = monthlyRunning; // a running monthly plan must be cancelled before buying a pass
          const on = pick === id;
          return (
            <button
              key={id}
              type="button"
              disabled={off}
              onClick={() => setPick(id)}
              className={`relative rounded-2xl border-2 p-4 text-left transition disabled:opacity-50 ${on ? "border-terracotta bg-terracotta/5" : "border-line bg-paper hover:border-saffron"}`}
            >
              {id === "year" && <span className="absolute -top-2.5 right-3 rounded-full bg-leaf px-2 py-0.5 text-[11px] font-bold text-white">Best value</span>}
              <span className="block text-sm font-semibold text-muted">{plan.label}</span>
              <span className="mt-1 block font-serif text-2xl font-semibold">
                {plan.price}
                <span className="text-sm font-normal text-muted">{plan.per}</span>
              </span>
              <span className="mt-1 block text-xs text-muted">{plan.note}</span>
            </button>
          );
        })}
      </div>
      {monthlyRunning ? (
        <p className="mt-3 text-sm text-muted">You&apos;re on the monthly plan. To switch to 6 months or 1 year, cancel your monthly plan below first.</p>
      ) : (
        <button
          onClick={() => billing.buy(pick)}
          disabled={billing.busy}
          className="mt-4 w-full rounded-xl bg-terracotta py-3 font-semibold text-white transition hover:brightness-110 disabled:opacity-60"
        >
          {billing.busy ? "Opening payment…" : `Pay ${p.price}${p.per} · ${p.label}`}
        </button>
      )}
      <p className="mt-2 text-center text-xs text-muted">
        UPI, Google Pay, PhonePe, cards or net banking. By paying you agree to our{" "}
        <a href="/terms" target="_blank" className="underline">Terms</a> and <a href="/refunds" target="_blank" className="underline">Refund policy</a>.
      </p>
      {billing.error && <p className="mt-2 text-center text-sm text-terracotta">{billing.error}</p>}
    </div>
  );
}

/** Thin bar shown during the free week, with a pop-up to choose a plan. */
export function TrialBanner({ billing }: { billing: Billing }) {
  const a = billing.access;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  if (!a.enabled || a.state !== "trial") return null;
  return (
    <>
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-saffron/15 px-4 py-1.5 text-center text-sm">
        <span>🎁 Your free week: <b>{left(a.trialEndsAt - now)}</b> left</span>
        <button onClick={billing.openPlans} className="font-semibold text-terracotta underline-offset-2 hover:underline">
          See plans (from ₹99/month)
        </button>
      </div>
      {billing.plansOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" onClick={billing.closePlans}>
          <div className="w-full max-w-2xl rounded-3xl bg-cream p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-start">
              <div>
                <h2 className="font-serif text-2xl font-semibold">Choose your Amma Plus plan</h2>
                <p className="text-sm text-muted">6-month and 1-year passes start when your free week ends, so you don&apos;t lose any free days.</p>
              </div>
              <button onClick={billing.closePlans} className="ml-auto text-xl text-muted hover:text-ink" aria-label="Close">✕</button>
            </div>
            <PlanPicker billing={billing} />
          </div>
        </div>
      )}
    </>
  );
}

/** Shown in place of Learn, Quiz, Flashcards and MUN once the free week is over. */
export function Paywall({ billing }: { billing: Billing }) {
  return (
    <div className="mx-auto max-w-2xl px-5 py-12 text-center">
      <Logo size={80} className="mx-auto" />
      <h2 className="mt-4 font-serif text-3xl font-semibold">Your free week is over</h2>
      <p className="mt-3 text-muted">
        I hope you enjoyed learning with Amma! Choose a plan to keep going. Your notes, progress and settings are all still here.
      </p>
      <div className="mt-6 rounded-3xl border border-line bg-paper p-6 text-left">
        <p className="font-serif text-2xl font-semibold">Amma Plus</p>
        <ul className="mb-5 mt-2 grid gap-1.5 text-sm sm:grid-cols-2">
          <li>💬 Unlimited chats with Amma</li>
          <li>📝 Quizzes and 🃏 flashcards</li>
          <li>📒 Amma reads your notes</li>
          <li>🌍 MUN mode</li>
        </ul>
        <PlanPicker billing={billing} />
      </div>
      <p className="mt-6 text-sm text-muted">You can still read and write your notes, and see your progress.</p>
    </div>
  );
}

/** Plan section for Settings. */
export function SubscriptionCard({ billing }: { billing: Billing }) {
  const a = billing.access;
  if (!a.enabled) return null;
  const prepaid = a.state === "active" && (a.plan === "half" || a.plan === "year");
  return (
    <section className="space-y-4 rounded-3xl border border-line bg-paper p-6">
      <h2 className="font-serif text-xl font-semibold">Your plan</h2>
      {a.state === "active" && a.plan === "monthly" ? (
        <>
          <p className="text-sm">
            <b className="text-leaf">Amma Plus is active</b> · Monthly, {PRICE}
            <br />
            <span className="text-muted">
              {a.cancelling
                ? `Renewal is cancelled. You can keep learning until ${day(a.paidUntil ?? 0)}.`
                : `Renews automatically. Paid until about ${day(a.paidUntil ?? 0)}.`}
            </span>
          </p>
          {!a.cancelling && (
            <button
              onClick={() => confirm("Stop your monthly plan from renewing? You keep access until the end of the month you've paid for.") && billing.cancel()}
              disabled={billing.busy}
              className="rounded-xl border border-line px-4 py-2 text-sm font-semibold text-terracotta hover:border-terracotta"
            >
              Cancel monthly plan
            </button>
          )}
          {a.cancelling && <PlanPicker billing={billing} />}
          {!a.cancelling && billing.error && <p className="text-sm text-terracotta">{billing.error}</p>}
        </>
      ) : prepaid ? (
        <>
          <p className="text-sm">
            <b className="text-leaf">Amma Plus is active</b> · {PLANS[a.plan!].label} pass
            <br />
            <span className="text-muted">Paid until {day(a.paidUntil ?? 0)}. It doesn&apos;t renew automatically. Buying another pass adds to this date.</span>
          </p>
          <PlanPicker billing={billing} />
        </>
      ) : a.state === "active" ? (
        <p className="text-sm">
          <b className="text-leaf">Amma Plus is active</b> · free access from AmmaGPT
          <br />
          <span className="text-muted">Until {day(a.paidUntil ?? 0)}. You won&apos;t be charged.</span>
        </p>
      ) : a.state === "trial" ? (
        <>
          <p className="text-sm text-muted">
            You&apos;re on your free week, until{" "}
            {new Date(a.trialEndsAt).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}. Choose a plan
            anytime: {PRICE_LINE}.
          </p>
          <PlanPicker billing={billing} />
        </>
      ) : (
        <>
          <p className="text-sm text-muted">Your free week is over. Choose a plan to keep learning with Amma.</p>
          <PlanPicker billing={billing} />
        </>
      )}
    </section>
  );
}
