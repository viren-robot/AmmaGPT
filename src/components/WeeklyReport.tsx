"use client";
import { useEffect, useMemo, useState } from "react";
import type { Note, Profile, Progress } from "@/lib/profile";
import { listSaved } from "@/lib/saved-client";

const WEEK = 7 * 86_400_000;
const day = (t: number) => new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const pct = (s: number, t: number) => (t ? Math.round((s / t) * 100) : 0);

/** "This week" summary for parents, with WhatsApp sharing. Built only from data already on the account. */
export default function WeeklyReport({
  profile,
  progress,
  notes,
  onPractise,
}: {
  profile: Profile;
  progress: Progress;
  notes: Note[];
  /** Start practice on a topic the child found hard. */
  onPractise: (topic: string) => void;
}) {
  const [now] = useState(() => Date.now());
  const since = now - WEEK;
  const [chats, setChats] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    listSaved("chats")
      .then((items) => setChats(items ? items.filter((c) => c.updatedAt >= since).length : null))
      .catch(() => setChats(null));
  }, [since]);

  const r = useMemo(() => {
    const topics = [...new Set((progress.log ?? []).filter((l) => l.at >= since).map((l) => l.topic))];
    const quizzes = progress.quizzes.filter((q) => (q.at ?? 0) >= since);
    const score = quizzes.reduce((a, q) => a + q.score, 0);
    const total = quizzes.reduce((a, q) => a + q.total, 0);
    const byTopic = new Map<string, { s: number; t: number }>();
    for (const q of quizzes) {
      const v = byTopic.get(q.topic) ?? { s: 0, t: 0 };
      byTopic.set(q.topic, { s: v.s + q.score, t: v.t + q.total });
    }
    const ranked = [...byTopic.entries()].map(([topic, v]) => ({ topic, p: pct(v.s, v.t) }));
    return {
      topics,
      quizzes: quizzes.length,
      avg: pct(score, total),
      strong: ranked.filter((x) => x.p >= 80).map((x) => x.topic),
      weak: ranked.filter((x) => x.p < 60).sort((a, b) => a.p - b.p).map((x) => x.topic),
      notes: notes.filter((n) => n.updatedAt >= since && n.body.trim()).length,
    };
  }, [progress, notes, since]);

  const active = r.topics.length + r.quizzes + r.notes + (chats ?? 0) > 0;
  const name = profile.name || "Your child";
  const text = [
    `📊 *${name}'s week on AmmaGPT* (${day(since)} – ${day(now)})`,
    profile.grade || profile.board ? `${[profile.grade, profile.board].filter(Boolean).join(" · ")}` : "",
    "",
    r.topics.length ? `📚 Studied ${r.topics.length} topic${r.topics.length === 1 ? "" : "s"}: ${r.topics.slice(0, 6).join(", ")}${r.topics.length > 6 ? "…" : ""}` : "",
    r.quizzes ? `📝 ${r.quizzes} quiz${r.quizzes === 1 ? "" : "zes"}, average score ${r.avg}%` : "",
    r.strong.length ? `💪 Doing well in: ${r.strong.slice(0, 3).join(", ")}` : "",
    r.weak.length ? `🎯 Needs more practice: ${r.weak.slice(0, 3).join(", ")}` : "",
    chats ? `💬 ${chats} study chat${chats === 1 ? "" : "s"} with Amma` : "",
    r.notes ? `📒 ${r.notes} note${r.notes === 1 ? "" : "s"} written or updated` : "",
    !active ? "No study activity this week yet. A few minutes a day makes a big difference! 🌱" : "",
    "",
    "— AmmaGPT · ammagpt.com",
  ]
    .filter((l, i, a) => l !== "" || (a[i - 1] ?? "") !== "")
    .join("\n");

  return (
    <section className="rounded-3xl border-2 border-saffron/40 bg-paper p-6">
      <div className="flex flex-wrap items-start gap-2">
        <div>
          <h3 className="font-serif text-xl font-semibold">This week for parents</h3>
          <p className="text-sm text-muted">
            {day(since)} – {day(now)} · share it with a parent or teacher
          </p>
        </div>
      </div>

      {active ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          <Box n={r.topics.length} label="topics studied" />
          <Box n={r.quizzes} label="quizzes taken" />
          <Box n={r.quizzes ? `${r.avg}%` : "—"} label="average score" />
          <Box n={chats ?? "—"} label="study chats" />
        </div>
      ) : (
        <p className="mt-4 text-sm text-muted">No study activity in the last 7 days yet. The report fills in as {name} learns with Amma.</p>
      )}

      {(r.strong.length > 0 || r.weak.length > 0) && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {r.strong.length > 0 && (
            <div className="rounded-2xl bg-leaf/10 p-3 text-sm">
              <b className="text-leaf">💪 Doing well</b>
              <p className="mt-1">{r.strong.slice(0, 4).join(", ")}</p>
            </div>
          )}
          {r.weak.length > 0 && (
            <div className="rounded-2xl bg-terracotta/10 p-3 text-sm">
              <b className="text-terracotta">🎯 Needs more practice</b>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {r.weak.slice(0, 4).map((t) => (
                  <button key={t} onClick={() => onPractise(t)} className="rounded-full border border-terracotta/40 bg-paper px-2.5 py-0.5 text-xs hover:border-terracotta">
                    Practise {t} →
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <a
          href={`https://wa.me/?text=${encodeURIComponent(text)}`}
          target="_blank"
          rel="noreferrer"
          className="rounded-xl bg-[#25D366] px-4 py-2 text-sm font-semibold text-white hover:brightness-105"
        >
          Share on WhatsApp
        </a>
        <button
          onClick={() => navigator.clipboard.writeText(text.replace(/\*/g, "")).then(() => (setCopied(true), setTimeout(() => setCopied(false), 1500)))}
          className="rounded-xl border border-line px-4 py-2 text-sm font-semibold hover:border-saffron"
        >
          {copied ? "Copied ✓" : "Copy report"}
        </button>
      </div>
    </section>
  );
}

function Box({ n, label }: { n: number | string; label: string }) {
  return (
    <div className="rounded-2xl border border-line bg-cream p-3 text-center">
      <div className="font-serif text-2xl font-semibold">{n}</div>
      <div className="text-xs text-muted">{label}</div>
    </div>
  );
}
