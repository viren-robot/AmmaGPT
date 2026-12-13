"use client";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

const PLANS = [
  { id: "monthly", label: "1 month", full: 99 },
  { id: "half", label: "6 months", full: 499 },
  { id: "year", label: "1 year", full: 899 },
];
const STEPS = [
  { icon: "🔑", title: "Get your code", body: "Find it in Settings → Invite friends." },
  { icon: "📲", title: "Share it", body: "One tap sends it on WhatsApp." },
  { icon: "🎁", title: "Both win", body: "Your friend saves 20%. You get 1 month free." },
];

/** Homepage referral section: the campaign image, three steps, and a plan picker that shows what a friend saves. */
export default function ReferralSection({ href, signedIn }: { href: string; signedIn: boolean }) {
  const [pick, setPick] = useState(0);
  const [step, setStep] = useState<number | null>(null);
  const p = PLANS[pick];
  const friend = Math.round(p.full * 0.8);
  return (
    <section id="invite" className="border-y border-line bg-paper py-16 sm:py-20">
      <div className="mx-auto grid max-w-5xl items-center gap-8 px-5 md:grid-cols-[minmax(0,320px)_1fr] md:gap-12">
        <Image
          src="/ads/invite-friend.png"
          width={1080}
          height={1920}
          alt="Invite a friend: they get 20% off their first plan, you get 1 month free"
          sizes="(min-width: 768px) 320px, 60vw"
          className="mx-auto w-3/5 max-w-[320px] rounded-3xl border border-line shadow-sm md:w-full"
        />
        <div>
          <p className="text-sm font-semibold text-terracotta">Refer a friend</p>
          <h2 className="mt-1 font-serif text-3xl font-semibold sm:text-4xl">Share Amma with another parent. You both win.</h2>

          <ol className="mt-6 grid gap-2 sm:grid-cols-3">
            {STEPS.map((s, k) => (
              <li key={s.title}>
                <button
                  type="button"
                  onClick={() => setStep(step === k ? null : k)}
                  aria-expanded={step === k}
                  className={`w-full rounded-2xl border p-4 text-left transition active:scale-[0.98] ${step === k ? "border-terracotta bg-terracotta/5" : "border-line bg-cream"}`}
                >
                  <span className="text-2xl">{s.icon}</span>
                  <span className="mt-1 block font-semibold">
                    {k + 1}. {s.title}
                  </span>
                  <span className={`block text-sm text-muted ${step === k ? "" : "sm:hidden"}`}>{s.body}</span>
                </button>
              </li>
            ))}
          </ol>

          <div className="mt-6 rounded-3xl border border-line bg-cream p-5">
            <p className="text-sm font-semibold">See what your friend saves:</p>
            <div className="mt-3 flex gap-2" role="radiogroup" aria-label="Friend's plan">
              {PLANS.map((x, k) => (
                <button
                  key={x.id}
                  type="button"
                  role="radio"
                  aria-checked={k === pick}
                  onClick={() => setPick(k)}
                  className={`flex-1 rounded-xl border px-2 py-2.5 text-sm font-semibold transition active:scale-95 ${
                    k === pick ? "border-terracotta bg-terracotta text-white" : "border-line bg-paper"
                  }`}
                >
                  {x.label}
                </button>
              ))}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 text-center" aria-live="polite">
              <div className="rounded-2xl bg-paper p-3">
                <div className="text-xs text-muted">Your friend pays</div>
                <div className="font-serif text-3xl font-semibold text-leaf">₹{friend}</div>
                <div className="text-xs text-muted line-through">₹{p.full}</div>
              </div>
              <div className="rounded-2xl bg-paper p-3">
                <div className="text-xs text-muted">You get</div>
                <div className="font-serif text-3xl font-semibold text-terracotta">1 month</div>
                <div className="text-xs text-muted">free, for each friend</div>
              </div>
            </div>
          </div>

          <Link
            href={href}
            className="mt-6 inline-block w-full rounded-xl bg-terracotta px-6 py-4 text-center font-semibold text-white transition hover:brightness-110 active:scale-[0.98] sm:w-auto"
          >
            {signedIn ? "Get my referral code" : "Sign up to get your code"}
          </Link>
          <p className="mt-2 text-xs text-muted">Friends enter your code right after they sign up. Up to 12 free months a year.</p>
        </div>
      </div>
    </section>
  );
}
