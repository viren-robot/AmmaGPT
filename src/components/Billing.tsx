"use client";
import { useEffect, useState } from "react";
import { postJSON } from "@/lib/api";
import type { Access } from "@/lib/billing";
import { PLAN_ORDER, PLANS, REMIND_DAYS, type PlanId } from "@/lib/plans";
import type { SessionUser } from "./LearnApp";
import Logo from "@/components/Logo";

export const PRICE = "₹99/month";
export const PRICE_LINE = "₹99 for 1 month · ₹499 for 6 months · ₹899 for 1 year";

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

  // Flip to "expired" the moment the free trial ends, without a reload.
  useEffect(() => {
    if (!access.enabled || access.state !== "trial") return;
    const id = setInterval(() => {
      if (Date.now() >= access.trialEndsAt) setAccess({ ...access, state: "expired" });
    }, 30_000);
    return () => clearInterval(id);
  }, [access]);

  /** Opens Razorpay for the chosen plan: always a one-time payment (no AutoPay mandate, which many banks decline). */
  const buy = async (plan: PlanId) => {
    setBusy(true);
    setError("");
    try {
      const p = PLANS[plan];
      const [created] = await Promise.all([
        postJSON<{ orderId: string; amount: number; currency: string; keyId: string }>("/api/billing/order", { plan }),
        loadCheckout(),
      ]);
      const target = { order_id: created.orderId, amount: created.amount, currency: created.currency };
      const checkout = new window.Razorpay!({
        key: created.keyId,
        ...target,
        name: "AmmaGPT",
        description: `Amma Plus · ${p.label} (${p.price}, one-time)`,
        prefill: { name: user.name, email: user.email ?? undefined },
        theme: { color: "#c4552d" },
        handler: async (r: RazorpayResponse) => {
          try {
            setAccess(await postJSON<Access>("/api/billing/verify-order", r));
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

  /** Enter a friend's referral code; throws the server's friendly reason if it doesn't work. */
  const redeem = async (code: string) => setAccess(await postJSON<Access>("/api/referral", { code }));
  /** Link a phone number verified with Firebase (its ID token) to this account. */
  const verifyPhone = async (idToken: string) => setAccess(await postJSON<Access>("/api/phone", { idToken }));

  return { access, busy, error, buy, cancel, redeem, verifyPhone, plansOpen, openPlans: () => setPlansOpen(true), closePlans: () => setPlansOpen(false) };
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

/** "Have a friend's code?": a small box to enter a referral code before paying. */
function CodeEntry({ billing }: { billing: Billing }) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-3 text-sm font-semibold text-terracotta underline underline-offset-2">
        🎁 Have a friend&apos;s referral code?
      </button>
    );
  const apply = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      await billing.redeem(code);
    } catch (x) {
      setErr(x instanceof Error ? x.message : "That code didn't work.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={apply} className="mt-3 space-y-1.5">
      <label htmlFor="ref-code" className="block text-sm font-semibold">
        Friend&apos;s referral code <span className="font-normal text-muted">(20% off your first plan)</span>
      </label>
      <div className="flex gap-2">
        <input
          id="ref-code"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 8))}
          placeholder="e.g. K7MPQ2"
          autoComplete="off"
          autoCapitalize="characters"
          className="min-w-0 flex-1 rounded-xl border border-line bg-cream px-3 py-2 font-mono tracking-widest uppercase focus:border-saffron focus:outline-none"
        />
        <button type="submit" disabled={busy || code.trim().length < 6} className="rounded-xl bg-leaf px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
          {busy ? "Checking…" : "Apply"}
        </button>
      </div>
      {err && <p className="text-sm text-terracotta">{err}</p>}
    </form>
  );
}

/** The three plans side by side; the learner picks one and pays. */
export function PlanPicker({ billing }: { billing: Billing }) {
  const a = billing.access;
  const monthlyRunning = a.enabled && a.monthlyActive;
  const [pick, setPick] = useState<PlanId>(monthlyRunning ? "monthly" : "year");
  const p = PLANS[pick];
  const discount = a.enabled ? a.discount : 0;
  /** Price after any friend discount, as "₹79". */
  const priceOf = (id: PlanId) => (discount ? `₹${Math.round((PLANS[id].amount / 100) * (1 - discount / 100))}` : PLANS[id].price);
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
                {priceOf(id)}
                {discount > 0 && <span className="ml-1.5 text-sm font-normal text-muted line-through">{plan.price}</span>}
                <span className="text-sm font-normal text-muted">{plan.per}</span>
              </span>
              <span className="mt-1 block text-xs text-muted">{plan.note}</span>
            </button>
          );
        })}
      </div>
      {discount > 0 && !monthlyRunning && (
        <p className="mt-3 rounded-xl bg-leaf/10 px-3 py-2 text-sm font-semibold text-leaf">🎁 Friend&apos;s code applied: {discount}% off your first plan</p>
      )}
      {a.enabled && a.canUseCode && !monthlyRunning && <CodeEntry billing={billing} />}
      {monthlyRunning ? (
        <p className="mt-3 text-sm text-muted">You have an older auto-renewing monthly plan. To buy a one-time plan, cancel the monthly plan below first.</p>
      ) : (
        <button
          onClick={() => billing.buy(pick)}
          disabled={billing.busy}
          className="mt-4 w-full rounded-xl bg-terracotta py-3 font-semibold text-white transition hover:brightness-110 disabled:opacity-60"
        >
          {billing.busy ? "Opening payment…" : `Pay ${priceOf(pick)}${p.per} · ${p.label}`}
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

/** Thin bar shown during the free trial, with a pop-up to choose a plan. */
export function TrialBanner({ billing }: { billing: Billing }) {
  const a = billing.access;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  if (!a.enabled || a.state !== "trial") return null;
  const ending = a.trialEndsAt - now <= REMIND_DAYS * 24 * 60 * 60 * 1000;
  return (
    <>
      <div
        className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-1.5 text-center text-sm ${
          ending ? "bg-terracotta/15" : "bg-saffron/15"
        }`}
      >
        <span>{ending ? "⏳ Free trial ending:" : "🎁 Your free trial:"} <b>{left(a.trialEndsAt - now)}</b> left</span>
        <button onClick={billing.openPlans} className="font-semibold text-terracotta underline-offset-2 hover:underline">
          See plans (from ₹99)
        </button>
      </div>
      {billing.plansOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" onClick={billing.closePlans}>
          <div className="w-full max-w-2xl rounded-3xl bg-cream p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-start">
              <div>
                <h2 className="font-serif text-2xl font-semibold">Choose your Amma Plus plan</h2>
                <p className="text-sm text-muted">Plans you buy start when your 10 free days end, so you don&apos;t lose any free days.</p>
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

/** Shown in place of Learn, Quiz, Flashcards and MUN once the free trial is over. */
export function Paywall({ billing }: { billing: Billing }) {
  return (
    <div className="mx-auto max-w-2xl px-5 py-12 text-center">
      <Logo size={80} className="mx-auto" />
      <h2 className="mt-4 font-serif text-3xl font-semibold">Your 10 free days are over</h2>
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
  const prepaid = a.state === "active" && a.plan !== null && !a.monthlyActive && !(a.plan === "monthly" && a.cancelling);
  return (
    <section className="space-y-4 rounded-3xl border border-line bg-paper p-6">
      <h2 className="font-serif text-xl font-semibold">Your plan</h2>
      {a.phone && <p className="text-sm text-muted">📱 Verified mobile: <span className="font-semibold text-ink">{a.phone}</span></p>}
      {a.state === "active" && a.monthlyActive || (a.state === "active" && a.plan === "monthly" && a.cancelling) ? (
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
            You&apos;re on your free trial, until{" "}
            {new Date(a.trialEndsAt).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}. Choose a plan
            anytime: {PRICE_LINE}.
          </p>
          <PlanPicker billing={billing} />
        </>
      ) : (
        <>
          <p className="text-sm text-muted">Your 10 free days are over. Choose a plan to keep learning with Amma.</p>
          <PlanPicker billing={billing} />
        </>
      )}
    </section>
  );
}
