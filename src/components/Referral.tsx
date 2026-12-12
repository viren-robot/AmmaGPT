"use client";
import { useEffect, useState } from "react";

type Ref = { enabled: true; code: string; link: string; joined: number; paid: number; percent: number; rewardDays: number } | { enabled: false };

/** "Invite friends" card: personal referral link, WhatsApp share and progress. */
export default function Referral() {
  const [r, setR] = useState<Ref | null>(null);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch("/api/referral", { cache: "no-store" })
      .then((x) => (x.ok ? x.json() : Promise.reject(new Error("Couldn't load your invite link."))))
      .then(setR)
      .catch((e: Error) => setErr(e.message));
  }, []);

  if (err) return null;
  if (!r || !r.enabled) return null;
  const message = `I use AmmaGPT for studying: an AI home tutor that follows the school syllabus (CBSE, ICSE, State boards). Try it free for 10 days, and get ${r.percent}% off your first plan with my link: ${r.link}`;

  return (
    <section className="space-y-4 rounded-3xl border-2 border-leaf/30 bg-paper p-6">
      <div>
        <h2 className="font-serif text-xl font-semibold">🎁 Invite friends, get free months</h2>
        <p className="mt-1 text-sm text-muted">
          Friends who join with your link get <b>{r.percent}% off</b> their first plan. You get <b>1 month free</b> for every friend who buys a plan.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <code className="min-w-0 flex-1 truncate rounded-xl border border-line bg-cream px-3 py-2 text-sm">{r.link}</code>
        <button
          onClick={() => navigator.clipboard.writeText(r.link).then(() => (setCopied(true), setTimeout(() => setCopied(false), 1500)))}
          className="rounded-xl border border-line px-4 py-2 text-sm font-semibold hover:border-saffron"
        >
          {copied ? "Copied ✓" : "Copy link"}
        </button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noreferrer"
          className="rounded-xl bg-[#25D366] px-4 py-2 text-sm font-semibold text-white hover:brightness-105"
        >
          Share on WhatsApp
        </a>
      </div>
      <div className="grid grid-cols-3 gap-3 text-center">
        <Stat n={r.joined} label="friends joined" />
        <Stat n={r.paid} label="friends subscribed" />
        <Stat n={r.paid} label="free months earned" />
      </div>
      <p className="text-xs text-muted">Up to 12 free months a year. Your code: {r.code}</p>
    </section>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <div className="rounded-2xl border border-line bg-cream p-3">
      <div className="font-serif text-2xl font-semibold">{n}</div>
      <div className="text-xs text-muted">{label}</div>
    </div>
  );
}
