"use client";
import { useState } from "react";
import type { Billing } from "@/components/Billing";
import type { Progress } from "@/lib/profile";
import { REMIND_DAYS, TRIAL_DAYS } from "@/lib/plans";

const DAY = 24 * 60 * 60 * 1000;

/**
 * End-of-trial reminder: in the last few days of the free trial, once a day, shows what the
 * child has done so far and offers the plans. "Remind me tomorrow" hides it until the next day.
 */
export default function TrialReminder({
  uid,
  name,
  billing,
  progress,
  notesCount,
}: {
  uid: string;
  name: string;
  billing: Billing;
  progress: Progress;
  notesCount: number;
}) {
  const a = billing.access;
  const key = `ammagpt.${uid}.trialReminder`;
  // Read the clock once, when the app opens.
  const [now] = useState(() => Date.now());
  const today = new Date(now).toDateString();
  const [open, setOpen] = useState(() => {
    if (!a.enabled || a.state !== "trial") return false;
    if (a.trialEndsAt - now > REMIND_DAYS * DAY) return false;
    return localStorage.getItem(key) !== today;
  });
  if (!open || !a.enabled || a.state !== "trial") return null;

  const dismiss = () => {
    localStorage.setItem(key, today);
    setOpen(false);
  };
  const ms = a.trialEndsAt - now;
  const days = Math.ceil(ms / DAY);
  const heading = days <= 1 ? "Today is the last day of your free trial" : `Only ${days} days left in your free trial`;

  // What happened during the trial.
  const since = a.trialEndsAt - TRIAL_DAYS * DAY;
  const topics = new Set(progress.log.filter((l) => l.at >= since).map((l) => l.topic.toLowerCase())).size;
  const quizzes = progress.quizzes.filter((q) => (q.at ?? 0) >= since);
  const avg = quizzes.length ? Math.round((quizzes.reduce((s, q) => s + q.score / q.total, 0) / quizzes.length) * 100) : null;
  const best = [...quizzes].sort((x, y) => y.score / y.total - x.score / x.total)[0];
  const stats = [
    { n: topics, label: topics === 1 ? "topic studied" : "topics studied" },
    { n: quizzes.length, label: quizzes.length === 1 ? "quiz taken" : "quizzes taken" },
    { n: avg === null ? "—" : `${avg}%`, label: "average quiz score" },
    { n: notesCount, label: notesCount === 1 ? "note written" : "notes written" },
  ];
  const didSomething = topics + quizzes.length + notesCount > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 sm:items-center sm:p-4" onClick={dismiss}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="trial-reminder-title"
        className="w-full max-w-lg animate-[fadeUp_.25s_ease-out] rounded-t-3xl bg-cream p-6 pb-safe-3 shadow-xl sm:rounded-3xl sm:pb-6"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-3xl">⏳</p>
        <h2 id="trial-reminder-title" className="mt-1 font-serif text-2xl font-semibold">{heading}</h2>
        <p className="mt-1 text-muted">
          {didSomething ? (
            <>Here&apos;s what <b className="text-ink">{name}</b> has done with Amma so far:</>
          ) : (
            <>There&apos;s still time, {name}! Ask Amma about today&apos;s class or take a quick quiz to see how it helps.</>
          )}
        </p>

        {didSomething && (
          <>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {stats.map((s) => (
                <div key={s.label} className="rounded-2xl border border-line bg-paper p-3 text-center">
                  <div className="font-serif text-2xl font-semibold">{s.n}</div>
                  <div className="text-xs text-muted">{s.label}</div>
                </div>
              ))}
            </div>
            {best && (
              <p className="mt-3 text-sm">
                🌟 Best quiz: <b>{best.topic}</b> ({best.score}/{best.total})
              </p>
            )}
          </>
        )}

        <p className="mt-4 text-sm text-muted">
          Keep the progress going from <b className="text-ink">₹99 for a month</b>, or ₹899 for a whole year (about ₹75 a month). One payment, no AutoPay. A plan bought now starts when the free days end.
        </p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <button
            onClick={() => {
              dismiss();
              billing.openPlans();
            }}
            className="flex-1 rounded-xl bg-terracotta py-3.5 font-semibold text-white transition hover:brightness-110 active:scale-[0.98]"
          >
            See plans
          </button>
          <button onClick={dismiss} className="flex-1 rounded-xl border border-line bg-paper py-3.5 font-semibold active:scale-[0.98]">
            Remind me tomorrow
          </button>
        </div>
      </div>
    </div>
  );
}
