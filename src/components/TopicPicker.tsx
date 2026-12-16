"use client";
import { useState } from "react";
import type { Progress } from "@/lib/profile";

export default function TopicPicker({
  title,
  subtitle,
  action,
  loading,
  error,
  onPick,
  progress,
  extra,
}: {
  title: string;
  subtitle: string;
  action: string;
  loading: boolean;
  error: string;
  onPick: (t: string) => void;
  progress: Progress;
  /** Optional settings shown under the topic box (e.g. how many quiz questions). */
  extra?: React.ReactNode;
}) {
  const [t, setT] = useState("");
  const recent = [...progress.topics].reverse().slice(0, 6);
  return (
    <div className="mx-auto max-w-xl px-5 py-12 text-center">
      <h2 className="font-serif text-3xl font-semibold">{title}</h2>
      <p className="mt-2 text-muted">{subtitle}</p>
      <form
        className="mt-6 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (t.trim() && !loading) onPick(t.trim());
        }}
      >
        <input
          value={t}
          onChange={(e) => setT(e.target.value)}
          maxLength={120}
          placeholder="Any topic — e.g. Fractions, the Mughal Empire, Python loops"
          className="flex-1 rounded-xl border border-line bg-paper px-4 py-3 outline-none focus:border-saffron"
        />
        <button disabled={loading || !t.trim()} className="rounded-xl bg-terracotta px-5 font-semibold text-white disabled:opacity-40">
          {loading ? "Making…" : action}
        </button>
      </form>
      {extra}
      {recent.length > 0 && (
        <div className="mt-5">
          <p className="mb-2 text-xs uppercase tracking-wide text-muted">From what you studied</p>
          <div className="flex flex-wrap justify-center gap-2">
            {recent.map((r) => (
              <button key={r} disabled={loading} onClick={() => onPick(r)} className="rounded-full border border-line bg-paper px-3 py-1.5 text-sm hover:border-saffron">
                {r}
              </button>
            ))}
          </div>
        </div>
      )}
      {error && <p className="mt-4 text-sm text-red-700">{error}</p>}
    </div>
  );
}
