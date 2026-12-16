"use client";
import { useEffect, useState } from "react";
import { postJSON, type Seed } from "@/lib/api";

const QUIZ_COUNTS = [5, 10, 15, 20];
const COUNT_KEY = "ammagpt.quizCount";
import type { Profile, Progress } from "@/lib/profile";
import Making from "./Making";
import TopicPicker from "./TopicPicker";

type Q = { question: string; options: string[]; answerIndex: number; explanation: string };

export default function Quiz({
  profile,
  progress,
  seed,
  onFinish,
}: {
  profile: Profile;
  progress: Progress;
  /** When set, the quiz is built straight away from this note. */
  seed?: Seed | null;
  onFinish: (topic: string, score: number, total: number) => void;
}) {
  const [topic, setTopic] = useState(seed?.topic ?? "");
  const [qs, setQs] = useState<Q[] | null>(null);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [loading, setLoading] = useState(Boolean(seed));
  const [err, setErr] = useState("");
  // How many questions: the learner's last choice is remembered on this device.
  const [count, setCount] = useState<number>(() => {
    const saved = typeof window === "undefined" ? NaN : Number(localStorage.getItem(COUNT_KEY));
    return QUIZ_COUNTS.includes(saved) ? saved : 5;
  });
  const pickCount = (n: number) => {
    setCount(n);
    localStorage.setItem(COUNT_KEY, String(n));
  };

  const load = (t: string, source?: string) =>
    postJSON<{ questions: Q[] }>("/api/quiz", { topic: t, count, profile, progress, source })
      .then((data) => {
        setQs(data.questions);
        setI(0);
        setScore(0);
        setPicked(null);
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Failed to make quiz"))
      .finally(() => setLoading(false));

  const start = (t: string) => {
    setTopic(t);
    setLoading(true);
    setErr("");
    void load(t);
  };

  // Build a quiz from a note as soon as one is handed over (the component is re-keyed per seed).
  useEffect(() => {
    if (seed) void load(seed.topic, seed.source);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once per seed
  }, []);

  if (!qs && loading && seed) return <Making what="a quiz" topic={topic} />;
  if (!qs)
    return (
      <TopicPicker
        title="Quiz time!"
        subtitle="Amma will make a quiz just for your level."
        action="Make my quiz"
        loading={loading}
        error={err}
        onPick={start}
        progress={progress}
        extra={
          <div className="mt-4">
            <p id="quiz-count" className="mb-2 text-sm font-semibold">How many questions?</p>
            <div className="mx-auto flex max-w-xs gap-2" role="radiogroup" aria-labelledby="quiz-count">
              {QUIZ_COUNTS.map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={count === n}
                  disabled={loading}
                  onClick={() => pickCount(n)}
                  className={`flex-1 rounded-xl border py-2.5 font-semibold transition active:scale-95 ${count === n ? "border-terracotta bg-terracotta text-white" : "border-line bg-paper hover:border-saffron"}`}
                >
                  {n}
                </button>
              ))}
            </div>
            {count >= 15 && <p className="mt-2 text-xs text-muted">Longer quizzes take a little longer to make.</p>}
          </div>
        }
      />
    );

  const done = i >= qs.length;
  if (done) {
    const pct = Math.round((score / qs.length) * 100);
    return (
      <div className="mx-auto max-w-xl px-5 py-12 text-center">
        <div className="text-6xl">{pct >= 80 ? "🌟" : pct >= 50 ? "💪" : "🤗"}</div>
        <h2 className="mt-4 font-serif text-3xl font-semibold">{score} / {qs.length}</h2>
        <p className="mt-2 text-muted">
          {pct >= 80 ? `Shabash, ${profile.name}! You really know ${topic}.` : pct >= 50 ? `Good effort, ${profile.name}! A little more practice and you'll have it.` : `That's okay, ${profile.name}. Mistakes are how we learn. Let's go over ${topic} together.`}
        </p>
        <button onClick={() => setQs(null)} className="mt-6 rounded-xl bg-terracotta px-6 py-3 font-semibold text-white">Another quiz</button>
      </div>
    );
  }

  const q = qs[i];
  const answered = picked !== null;
  return (
    <div className="mx-auto max-w-2xl px-5 py-8">
      <div className="mb-4 flex items-center justify-between text-sm text-muted">
        <span>{topic}</span>
        <span>Question {i + 1} of {qs.length}</span>
      </div>
      <div className="mb-6 h-2 overflow-hidden rounded-full bg-line">
        <div className="h-full bg-saffron transition-all" style={{ width: `${(i / qs.length) * 100}%` }} />
      </div>
      <h2 className="font-serif text-2xl font-semibold">{q.question}</h2>
      <div className="mt-5 space-y-2">
        {q.options.map((o, k) => {
          const isRight = k === q.answerIndex;
          const cls = !answered
            ? "border-line bg-paper hover:border-saffron"
            : isRight
              ? "border-leaf bg-leaf/10"
              : k === picked
                ? "border-terracotta bg-terracotta/10"
                : "border-line bg-paper opacity-60";
          return (
            <button
              key={k}
              disabled={answered}
              onClick={() => {
                setPicked(k);
                if (isRight) setScore((s) => s + 1);
              }}
              className={`block w-full rounded-2xl border p-4 text-left transition ${cls}`}
            >
              <span className="mr-2 font-semibold">{String.fromCharCode(65 + k)}.</span>
              {o}
            </button>
          );
        })}
      </div>
      {answered && (
        <div className="mt-5 rounded-2xl border border-line bg-paper p-4">
          <p className="font-semibold">{picked === q.answerIndex ? "Correct! 🎉" : "Not quite — here's why:"}</p>
          <p className="mt-1 text-muted">{q.explanation}</p>
          <button
            onClick={() => {
              const next = i + 1;
              if (next >= qs.length) onFinish(topic, score, qs.length);
              setI(next);
              setPicked(null);
            }}
            className="mt-4 rounded-xl bg-terracotta px-5 py-2.5 font-semibold text-white"
          >
            {i + 1 >= qs.length ? "See my result" : "Next →"}
          </button>
        </div>
      )}
    </div>
  );
}
