"use client";
import { useState } from "react";
import type { Profile, Progress } from "@/lib/profile";
import TopicPicker from "./TopicPicker";

type Card = { front: string; back: string };

export default function Flashcards({ profile, progress, onTopic }: { profile: Profile; progress: Progress; onTopic: (t: string) => void }) {
  const [topic, setTopic] = useState("");
  const [cards, setCards] = useState<Card[] | null>(null);
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [known, setKnown] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const start = async (t: string) => {
    setTopic(t);
    setLoading(true);
    setErr("");
    try {
      const res = await fetch("/api/flashcards", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ topic: t, profile, progress }) });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || res.statusText);
      const data = await res.json();
      setCards(data.cards);
      setI(0);
      setFlipped(false);
      setKnown(new Set());
      onTopic(t);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to make cards");
    } finally {
      setLoading(false);
    }
  };

  if (!cards) return <TopicPicker title="Flashcards" subtitle="Quick cards with memory hooks from the things you love." action="Make cards" loading={loading} error={err} onPick={start} progress={progress} />;

  const card = cards[i];
  const go = (d: number) => {
    setFlipped(false);
    setI((x) => (x + d + cards.length) % cards.length);
  };

  return (
    <div className="mx-auto max-w-xl px-5 py-8">
      <div className="mb-4 flex items-center justify-between text-sm text-muted">
        <button onClick={() => setCards(null)} className="hover:text-ink">← New topic</button>
        <span>{topic} · {i + 1}/{cards.length} · {known.size} known</span>
      </div>
      <button onClick={() => setFlipped((f) => !f)} className={`flip block h-72 w-full ${flipped ? "flipped" : ""}`} aria-label="Flip card">
        <div className="flip-inner relative h-full w-full">
          <div className="flip-face absolute inset-0 flex items-center justify-center rounded-3xl border border-line bg-paper p-8 shadow-sm">
            <p className="font-serif text-2xl font-semibold">{card.front}</p>
          </div>
          <div className="flip-face flip-back absolute inset-0 flex items-center justify-center rounded-3xl border border-saffron bg-saffron/10 p-8">
            <p className="text-lg">{card.back}</p>
          </div>
        </div>
      </button>
      <p className="mt-2 text-center text-xs text-muted">Tap the card to flip</p>
      <div className="mt-5 flex justify-center gap-2">
        <button onClick={() => go(-1)} className="rounded-xl border border-line px-4 py-2.5">←</button>
        <button
          onClick={() => {
            setKnown((s) => { const n = new Set(s); n.delete(i); return n; });
            go(1);
          }}
          className="rounded-xl border border-terracotta px-4 py-2.5 text-terracotta"
        >
          Still learning
        </button>
        <button
          onClick={() => {
            setKnown((s) => new Set(s).add(i));
            go(1);
          }}
          className="rounded-xl bg-leaf px-4 py-2.5 font-semibold text-white"
        >
          I know this ✓
        </button>
        <button onClick={() => go(1)} className="rounded-xl border border-line px-4 py-2.5">→</button>
      </div>
    </div>
  );
}
