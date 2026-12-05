"use client";
import Link from "next/link";
import { useState } from "react";
import Chat from "@/components/Chat";
import Flashcards from "@/components/Flashcards";
import Onboarding from "@/components/Onboarding";
import Quiz from "@/components/Quiz";
import { useLearner } from "@/lib/store";
import UserMenu from "./UserMenu";

export type SessionUser = { id: string; name: string; image: string | null };

const TABS = [
  { id: "learn", label: "Learn", icon: "💬" },
  { id: "quiz", label: "Quiz", icon: "📝" },
  { id: "cards", label: "Flashcards", icon: "🃏" },
  { id: "me", label: "My progress", icon: "🌱" },
] as const;
type Tab = (typeof TABS)[number]["id"];

export default function LearnApp({ user }: { user: SessionUser }) {
  const { ready, profile, progress, setProfile, addTopic, addQuiz, reset } = useLearner(user.id);
  const [tab, setTab] = useState<Tab>("learn");
  const [editing, setEditing] = useState(false);
  const [chatKey, setChatKey] = useState(0);

  if (!ready) return null;
  if (!profile || editing)
    return (
      <Onboarding
        initial={profile}
        suggestedName={user.name.split(" ")[0] ?? ""}
        onCancel={profile ? () => setEditing(false) : undefined}
        onDone={(p) => {
          setProfile(p);
          setEditing(false);
        }}
      />
    );

  return (
    <div className="flex h-dvh flex-col">
      <header className="border-b border-line bg-paper/80 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          <Link href="/" className="flex items-center gap-2">
            <span className="text-2xl">🪔</span>
            <span className="font-serif text-xl font-semibold">AmmaGPT</span>
          </Link>
          <nav className="ml-auto flex gap-1">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`rounded-full px-3 py-1.5 text-sm font-semibold transition ${tab === t.id ? "bg-terracotta text-white" : "text-muted hover:bg-cream"}`}
              >
                <span className="sm:mr-1">{t.icon}</span>
                <span className="hidden sm:inline">{t.label}</span>
              </button>
            ))}
          </nav>
          {tab === "learn" && (
            <button onClick={() => setChatKey((k) => k + 1)} className="rounded-full border border-line px-3 py-1.5 text-sm" title="New conversation">
              ＋ New
            </button>
          )}
          <UserMenu user={user} />
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto">
        {/* Chat stays mounted so the conversation survives tab switches. */}
        <div className={tab === "learn" ? "h-full" : "hidden"}>
          <Chat key={chatKey} profile={profile} progress={progress} onTopic={addTopic} />
        </div>
        {tab === "quiz" && (
          <Quiz
            profile={profile}
            progress={progress}
            onFinish={(t, s, n) => {
              addTopic(t);
              addQuiz(t, s, n);
            }}
          />
        )}
        {tab === "cards" && <Flashcards profile={profile} progress={progress} onTopic={addTopic} />}
        {tab === "me" && (
          <div className="mx-auto max-w-3xl space-y-5 px-5 py-8">
            <section className="rounded-3xl border border-line bg-paper p-6">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="font-serif text-2xl font-semibold">{profile.name}</h2>
                  <p className="text-sm text-muted">
                    {[profile.age, profile.level, profile.style, `${profile.pace} pace`, profile.language].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <button onClick={() => setEditing(true)} className="rounded-xl border border-line px-4 py-2 text-sm font-semibold">Edit</button>
              </div>
              {profile.interests.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {profile.interests.map((i) => (
                    <span key={i} className="rounded-full bg-saffron/15 px-3 py-1 text-sm">{i}</span>
                  ))}
                </div>
              )}
              {profile.goals && <p className="mt-4 text-sm"><b>Goal:</b> {profile.goals}</p>}
            </section>

            <div className="grid gap-4 sm:grid-cols-3">
              <Stat label="Topics explored" value={progress.topics.length} />
              <Stat label="Quizzes taken" value={progress.quizzes.length} />
              <Stat
                label="Average score"
                value={
                  progress.quizzes.length
                    ? `${Math.round((progress.quizzes.reduce((a, q) => a + q.score / q.total, 0) / progress.quizzes.length) * 100)}%`
                    : "—"
                }
              />
            </div>

            <section className="rounded-3xl border border-line bg-paper p-6">
              <h3 className="font-serif text-lg font-semibold">Quiz history</h3>
              {progress.quizzes.length === 0 ? (
                <p className="mt-2 text-sm text-muted">No quizzes yet. Amma will remember how you do and adjust lessons.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {[...progress.quizzes].reverse().map((q, k) => {
                    const pct = q.score / q.total;
                    return (
                      <li key={k} className="flex items-center gap-3 text-sm">
                        <span className="flex-1">{q.topic}</span>
                        <div className="h-2 w-32 overflow-hidden rounded-full bg-line">
                          <div className={`h-full ${pct >= 0.8 ? "bg-leaf" : pct >= 0.5 ? "bg-saffron" : "bg-terracotta"}`} style={{ width: `${pct * 100}%` }} />
                        </div>
                        <span className="w-10 text-right tabular-nums">{q.score}/{q.total}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <p className="text-center text-xs text-muted">
              Amma uses your profile and this history to tailor every answer. It&apos;s saved for your account in this browser.{" "}
              <button
                className="underline"
                onClick={() => {
                  if (confirm("Erase your profile and progress?")) reset();
                }}
              >
                Start over
              </button>
            </p>
          </div>
        )}
      </main>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-3xl border border-line bg-paper p-5 text-center">
      <div className="font-serif text-3xl font-semibold">{value}</div>
      <div className="mt-1 text-sm text-muted">{label}</div>
    </div>
  );
}
