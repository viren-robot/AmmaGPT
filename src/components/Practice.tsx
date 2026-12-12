"use client";
import { useEffect, useRef, useState } from "react";
import type { PracticeSet } from "@/app/api/practice/route";
import { postJSON } from "@/lib/api";
import { SUBJECT_IDEAS, type Profile, type Progress } from "@/lib/profile";
import Making from "./Making";

type Q = PracticeSet["questions"][number];
type Mark = "right" | "wrong";
const TYPE: Record<Q["type"], string> = { mcq: "Multiple choice", fill: "Fill in the blank", short: "Short answer", long: "Long answer", numerical: "Numerical" };
const input = "w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none focus:border-saffron";

/** Textbook-style practice for one chapter of the learner's syllabus. */
export default function Practice({
  profile,
  progress,
  seed,
  onFinish,
  onAsk,
}: {
  profile: Profile;
  progress: Progress;
  /** A topic handed over (e.g. "Needs more practice" in the weekly report). */
  seed?: { key: number; topic: string } | null;
  onFinish: (topic: string, score: number, total: number) => void;
  /** Open a chat with Amma about one question. */
  onAsk: (prompt: string) => void;
}) {
  const [subject, setSubject] = useState(profile.subjects[0] ?? "");
  const [chapter, setChapter] = useState(seed?.topic ?? "");
  const [level, setLevel] = useState<"practice" | "exam">("practice");
  const [chapters, setChapters] = useState<string[]>([]);
  const [suggesting, setSuggesting] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [set, setSet] = useState<PracticeSet | null>(null);
  const [marks, setMarks] = useState<Record<number, Mark>>({});
  const [picked, setPicked] = useState<Record<number, number>>({});
  const [shown, setShown] = useState<Record<number, boolean>>({});
  const reported = useRef(false);

  const total = set?.questions.length ?? 0;
  const done = Object.keys(marks).length;
  const score = Object.values(marks).filter((m) => m === "right").length;

  useEffect(() => {
    if (set && done === total && total > 0 && !reported.current) {
      reported.current = true;
      onFinish(`${subject}: ${chapter}`.slice(0, 80), score, total);
    }
  }, [set, done, total, score, subject, chapter, onFinish]);

  const suggest = async () => {
    setSuggesting(true);
    setErr("");
    try {
      const r = await postJSON<{ chapters: string[] }>("/api/practice/chapters", { subject, profile });
      setChapters(r.chapters);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't suggest chapters.");
    } finally {
      setSuggesting(false);
    }
  };

  const generate = async () => {
    setLoading(true);
    setErr("");
    try {
      const r = await postJSON<PracticeSet>("/api/practice", { subject, chapter, level, profile, progress });
      setSet(r);
      setMarks({});
      setPicked({});
      setShown({});
      reported.current = false;
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Couldn't make the practice set.");
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <Making what="your practice set" topic={`${subject} · ${chapter}`} />;

  if (set)
    return (
      <div className="mx-auto max-w-3xl px-5 py-6">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <button onClick={() => setSet(null)} className="text-sm text-muted hover:text-ink">← New practice set</button>
          <span className="ml-auto rounded-full bg-saffron/15 px-3 py-1 text-sm font-semibold">
            {done}/{total} done · {score} right
          </span>
        </div>
        <h2 className="font-serif text-2xl font-semibold">{set.title}</h2>
        <p className="mt-1 text-sm text-muted">
          {profile.grade} {profile.board} · Try each question first, then check the answer.
        </p>

        <ol className="mt-5 space-y-4">
          {set.questions.map((q, i) => {
            const mcq = q.type === "mcq" && q.options.length === 4 && q.answerIndex >= 0;
            const open = shown[i] || picked[i] !== undefined;
            return (
              <li key={i} className="rounded-2xl border border-line bg-paper p-5">
                <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold">Q{i + 1}.</span>
                  <span className="rounded-full bg-cream px-2 py-0.5">{TYPE[q.type]}</span>
                  <span className="rounded-full bg-cream px-2 py-0.5">{q.marks} mark{q.marks === 1 ? "" : "s"}</span>
                  {marks[i] && <span className={`ml-auto font-semibold ${marks[i] === "right" ? "text-leaf" : "text-terracotta"}`}>{marks[i] === "right" ? "✓ Got it" : "✗ Not yet"}</span>}
                </div>
                <p className="whitespace-pre-wrap font-medium">{q.question}</p>

                {mcq && (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {q.options.map((o, k) => {
                      const answered = picked[i] !== undefined;
                      const cls = !answered
                        ? "border-line hover:border-saffron"
                        : k === q.answerIndex
                          ? "border-leaf bg-leaf/10"
                          : k === picked[i]
                            ? "border-terracotta bg-terracotta/10"
                            : "border-line opacity-60";
                      return (
                        <button
                          key={k}
                          disabled={answered}
                          onClick={() => {
                            setPicked((p) => ({ ...p, [i]: k }));
                            setMarks((m) => ({ ...m, [i]: k === q.answerIndex ? "right" : "wrong" }));
                          }}
                          className={`rounded-xl border p-3 text-left text-sm ${cls}`}
                        >
                          <b className="mr-1">{String.fromCharCode(65 + k)}.</b> {o}
                        </button>
                      );
                    })}
                  </div>
                )}

                {!mcq && !shown[i] && (
                  <button onClick={() => setShown((s) => ({ ...s, [i]: true }))} className="mt-3 rounded-xl border border-line px-4 py-2 text-sm font-semibold hover:border-saffron">
                    Show answer
                  </button>
                )}

                {open && (
                  <div className="mt-3 rounded-xl bg-cream p-3 text-sm">
                    {!mcq && (
                      <p className="whitespace-pre-wrap">
                        <b>Answer:</b> {q.answer}
                      </p>
                    )}
                    <p className={`${mcq ? "" : "mt-2"} text-muted`}>{q.explanation}</p>
                    {!mcq && !marks[i] && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <span className="self-center text-xs text-muted">Did you get it?</span>
                        <button onClick={() => setMarks((m) => ({ ...m, [i]: "right" }))} className="rounded-lg bg-leaf px-3 py-1 text-xs font-semibold text-white">I got it ✓</button>
                        <button onClick={() => setMarks((m) => ({ ...m, [i]: "wrong" }))} className="rounded-lg border border-terracotta px-3 py-1 text-xs font-semibold text-terracotta">Not yet</button>
                      </div>
                    )}
                    <button
                      onClick={() => onAsk(`Help me with this ${subject} question from "${chapter}": ${q.question}\nGuide me step by step and check my understanding.`)}
                      className="mt-3 block text-xs font-semibold text-terracotta hover:underline"
                    >
                      💬 Ask Amma to explain this
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ol>

        {done === total && (
          <div className="mt-6 rounded-2xl border-2 border-leaf/40 bg-leaf/10 p-5 text-center">
            <p className="font-serif text-2xl font-semibold">
              {score} / {total}
            </p>
            <p className="mt-1 text-sm text-muted">Saved to your progress and the weekly report.</p>
            <button onClick={generate} className="mt-3 rounded-xl bg-terracotta px-5 py-2.5 text-sm font-semibold text-white">Another set on this chapter</button>
          </div>
        )}
      </div>
    );

  const subjects = [...new Set([...profile.subjects, ...SUBJECT_IDEAS])];
  return (
    <div className="mx-auto max-w-2xl px-5 py-8">
      <h2 className="font-serif text-3xl font-semibold">Chapter practice 📘</h2>
      <p className="mt-1 text-muted">
        Textbook-style questions for {profile.grade || "your class"}
        {profile.board ? `, ${profile.board}` : ""}: MCQs, fill in the blanks, short and long answers{" "}
        and numericals, with model answers.
      </p>
      <div className="mt-6 space-y-4 rounded-3xl border border-line bg-paper p-6">
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">Subject</span>
          <input
            className={input}
            list="practice-subjects"
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value);
              setChapters([]);
            }}
            placeholder="e.g. Science"
            maxLength={60}
          />
          <datalist id="practice-subjects">{subjects.map((s) => <option key={s} value={s} />)}</datalist>
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">Chapter</span>
          <input className={input} value={chapter} onChange={(e) => setChapter(e.target.value)} placeholder="e.g. Force and Pressure" maxLength={160} />
        </label>
        <div>
          <button onClick={suggest} disabled={!subject.trim() || suggesting} className="text-sm font-semibold text-terracotta hover:underline disabled:opacity-50">
            {suggesting ? "Finding chapters…" : "✨ Suggest chapters for my class"}
          </button>
          {chapters.length > 0 && (
            <>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {chapters.map((c) => (
                  <button key={c} onClick={() => setChapter(c)} className={`rounded-full border px-3 py-1 text-xs ${chapter === c ? "border-terracotta bg-terracotta text-white" : "border-line bg-cream hover:border-saffron"}`}>
                    {c}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-xs text-muted">Suggested by Amma. Check they match your textbook&apos;s edition.</p>
            </>
          )}
        </div>
        <div className="flex gap-2 text-sm">
          {(["practice", "exam"] as const).map((l) => (
            <button key={l} onClick={() => setLevel(l)} className={`rounded-full border px-3 py-1.5 ${level === l ? "border-terracotta bg-terracotta text-white" : "border-line"}`}>
              {l === "practice" ? "Practice level" : "Exam level"}
            </button>
          ))}
        </div>
        {err && <p className="text-sm text-terracotta">{err}</p>}
        <button
          onClick={generate}
          disabled={!subject.trim() || !chapter.trim()}
          className="w-full rounded-xl bg-terracotta py-3 font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
        >
          Make my practice set
        </button>
        <p className="text-center text-xs text-muted">Original questions in your textbook&apos;s style. Check important facts with your teacher or textbook.</p>
      </div>
    </div>
  );
}
