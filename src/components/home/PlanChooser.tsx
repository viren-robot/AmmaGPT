"use client";
import Link from "next/link";
import { useState } from "react";

type Plan = { id: string; label: string; price: string; note: string; perDay: string; best?: boolean };

/** Pricing cards you can tap: the chosen plan is highlighted and the button below spells out what happens. */
export default function PlanChooser({ plans, href, signedIn }: { plans: Plan[]; href: string; signedIn: boolean }) {
  const [pick, setPick] = useState(plans.find((p) => p.best)?.id ?? plans[0].id);
  const p = plans.find((x) => x.id === pick)!;
  return (
    <div className="mt-10">
      <div className="grid gap-3 text-left sm:grid-cols-3 sm:gap-4" role="radiogroup" aria-label="Plans">
        {plans.map((c) => {
          const on = c.id === pick;
          return (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setPick(c.id)}
              className={`relative flex items-center gap-4 rounded-3xl border-2 bg-paper p-5 text-left transition active:scale-[0.98] sm:block sm:p-6 ${
                on ? "border-terracotta shadow-md" : "border-line hover:border-saffron"
              }`}
            >
              {c.best && <span className="absolute -top-3 right-5 rounded-full bg-leaf px-3 py-1 text-xs font-bold text-white">Best value</span>}
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 sm:hidden ${on ? "border-terracotta" : "border-line"}`}
                aria-hidden
              >
                {on && <span className="h-3 w-3 rounded-full bg-terracotta" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-muted">{c.label}</span>
                <span className="mt-0.5 block font-serif text-3xl font-semibold sm:mt-1 sm:text-4xl">{c.price}</span>
                <span className="mt-1 block text-sm text-muted">{c.note}</span>
              </span>
              <span className="shrink-0 rounded-full bg-saffron/15 px-2.5 py-1 text-xs font-semibold sm:mt-3 sm:inline-block">{c.perDay}</span>
            </button>
          );
        })}
      </div>
      <Link
        href={href}
        className="mt-6 inline-block w-full rounded-xl bg-terracotta px-6 py-4 text-center font-semibold text-white transition hover:brightness-110 active:scale-[0.98] sm:w-auto sm:px-10"
      >
        {signedIn ? `Open AmmaGPT · ${p.label} plan ${p.price}` : `Start 10 days free · then ${p.price} for ${p.label}`}
      </Link>
      <p className="mt-2 text-xs text-muted">No card needed to start. Pick and pay for a plan inside the app whenever youYou choose and pay only after the free days, inside the app. No card needed to start.apos;re ready.</p>
    </div>
  );
}
