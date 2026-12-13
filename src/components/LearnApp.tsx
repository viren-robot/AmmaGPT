"use client";
import Link from "next/link";
import { useCallback, useState } from "react";
import { Paywall, TrialBanner, useBilling } from "@/components/Billing";
import Chat, { type SavedChat } from "@/components/Chat";
import History from "@/components/History";
import Flashcards from "@/components/Flashcards";
import Mun from "@/components/Mun";
import Practice from "@/components/Practice";
import WeeklyReport from "@/components/WeeklyReport";
import Notes from "@/components/Notes";
import ProfileForm from "@/components/Onboarding";
import PhoneGate from "@/components/PhoneGate";
import Quiz from "@/components/Quiz";
import Settings from "@/components/Settings";
import TrialReminder from "@/components/TrialReminder";
import type { Seed } from "@/lib/api";
import { getSaved, newSavedId } from "@/lib/saved-client";
import type { UIMessage } from "ai";
import type { Access } from "@/lib/billing";
import type { Note } from "@/lib/profile";
import { useLearner } from "@/lib/store";
import UserMenu from "./UserMenu";
import Logo from "@/components/Logo";

export type SessionUser = { id: string; name: string; email: string | null; image: string | null; isAdmin?: boolean };

const TABS = [
  { id: "learn", label: "Learn", icon: "💬" },
  { id: "notes", label: "Notes", icon: "📒" },
  { id: "quiz", label: "Quiz", icon: "📝" },
  { id: "cards", label: "Flashcards", icon: "🃏" },
  { id: "practice", label: "Practice", icon: "📘" },
  { id: "mun", label: "MUN", icon: "🌍" },
  { id: "me", label: "Progress", icon: "🌱" },
  { id: "settings", label: "Settings", icon: "⚙️" },
] as const;
type Tab = (typeof TABS)[number]["id"];

/** Phones: the four most-used screens sit in the bottom bar; the rest open from "More". */
const BOTTOM: Tab[] = ["learn", "practice", "notes", "me"];
const MORE: { id: Tab; hint: string }[] = [
  { id: "quiz", hint: "5 quick questions on any topic" },
  { id: "cards", hint: "Revise with flip cards" },
  { id: "mun", hint: "Speech and resolution from a guide" },
  { id: "settings", hint: "Profile, plan and invite friends" },
];
const tabInfo = (id: Tab) => TABS.find((t) => t.id === id)!;

export default function LearnApp({ user, access }: { user: SessionUser; access: Access }) {
  const learner = useLearner(user.id);
  const billing = useBilling(access, user);
  const locked = billing.access.enabled && billing.access.state === "expired";
  const { ready, profile, progress, notes, setProfile, addTopic, addQuiz } = learner;
  // A link like /learn?tab=settings opens that screen first.
  const [tab, setTab] = useState<Tab>(() => {
    const want = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("tab");
    return TABS.some((t) => t.id === want) ? (want as Tab) : "learn";
  });
  // Re-keying the chat starts a fresh conversation, optionally with a prompt (e.g. about a note).
  const [chat, setChat] = useState<{ key: number; id: string; prompt?: string; initial?: UIMessage[] }>(() => ({ key: 0, id: newSavedId() }));
  const [historyOpen, setHistoryOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [historyVersion, setHistoryVersion] = useState(0);
  const [historyErr, setHistoryErr] = useState("");
  const bumpHistory = useCallback(() => setHistoryVersion((v) => v + 1), []);
  const newChat = (prompt?: string) => setChat((c) => ({ key: c.key + 1, id: newSavedId(), prompt }));
  const [quizSeed, setQuizSeed] = useState<Seed | null>(null);
  const [cardSeed, setCardSeed] = useState<Seed | null>(null);
  const [practiceSeed, setPracticeSeed] = useState<{ key: number; topic: string } | null>(null);

  if (!ready) return null;
  // Right after Google sign-in: verify a mobile number by SMS (once per account, not needed while a paid plan is active).
  if (billing.access.enabled && billing.access.phoneNeeded) return <PhoneGate onVerified={billing.verifyPhone} />;
  if (!profile) {
    const acc = billing.access;
    return (
      <ProfileForm
        suggestedName={user.name.split(" ")[0] ?? ""}
        onDone={setProfile}
        referral={acc.enabled ? { canUse: acc.canUseCode, applied: acc.discount > 0, percent: 20, redeem: billing.redeem } : undefined}
      />
    );
  }

  const seedFrom = (n: Note): Seed => ({ key: Date.now(), topic: n.title || n.subject || "My note", source: n.body });

  return (
    <div className="flex h-dvh flex-col">
      <header className="border-b border-line bg-paper/80 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-2 px-3 py-3 sm:gap-3 sm:px-4">
          <Link href="/" className="flex shrink-0 items-center gap-2">
            <Logo size={34} />
            <span className="hidden font-serif text-xl font-semibold md:inline">AmmaGPT</span>
          </Link>
          <h1 className="min-w-0 truncate font-serif text-lg font-semibold sm:hidden">{tabInfo(tab).label}</h1>
          {/* On small phones the tabs scroll sideways so New, History and the profile menu always fit. */}
          <nav className="no-scrollbar ml-auto hidden min-w-0 gap-1 overflow-x-auto sm:flex">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                title={t.label}
                className={`shrink-0 rounded-full px-2.5 py-1.5 text-sm font-semibold transition ${tab === t.id ? "bg-terracotta text-white" : "text-muted hover:bg-cream"}`}
              >
                <span className="lg:mr-1">{t.icon}</span>
                <span className="hidden lg:inline">{t.label}</span>
              </button>
            ))}
          </nav>
          {tab === "learn" && !locked && (
            <>
              <button onClick={() => setHistoryOpen(true)} className="ml-auto shrink-0 rounded-full border border-line px-3 py-2 text-sm sm:ml-0" title="Past chats" aria-label="Past chats">
                🕘<span className="hidden sm:inline"> History</span>
              </button>
              <button onClick={() => newChat()} className="shrink-0 rounded-full border border-line px-3 py-2 text-sm" title="New conversation" aria-label="New conversation">
                ＋<span className="hidden sm:inline"> New</span>
              </button>
            </>
          )}
          <div className={tab === "learn" && !locked ? "" : "ml-auto sm:ml-0"}>
            <UserMenu user={user} />
          </div>
        </div>
      </header>
      <TrialBanner billing={billing} />
      <TrialReminder uid={user.id} name={profile.name} billing={billing} progress={progress} notesCount={notes.length} />

      <main className="min-h-0 flex-1 overflow-y-auto">
        {/* Chat stays mounted so the conversation survives tab switches. */}
        {locked && (tab === "learn" || tab === "quiz" || tab === "cards" || tab === "mun" || tab === "practice") && <Paywall billing={billing} />}
        <div className={tab === "learn" && !locked ? "h-full" : "hidden"}>
          <Chat
            key={chat.key}
            chatId={chat.id}
            initialMessages={chat.initial}
            onSaved={bumpHistory}
            profile={profile} progress={progress} notes={notes} initialPrompt={chat.prompt} onTopic={addTopic} />
        </div>
        {/* MUN stays mounted so a drafted speech survives tab switches. */}
        <div className={tab === "mun" && !locked ? "" : "hidden"}>
          <Mun profile={profile} progress={progress} onTopic={addTopic} />
        </div>
        {tab === "notes" && (
          <Notes
            notes={notes}
            sync={learner.notesSync}
            profile={profile}
            addNote={learner.addNote}
            updateNote={learner.updateNote}
            deleteNote={learner.deleteNote}
            onAsk={(n) => {
              newChat(
                `Please go through my note “${n.title || "Untitled"}”. Explain it simply, point out anything I got wrong or missed, and ask me a question to check I understood.`,
              );
              setTab("learn");
            }}
            onQuiz={(n) => {
              setQuizSeed(seedFrom(n));
              setTab("quiz");
            }}
            onCards={(n) => {
              setCardSeed(seedFrom(n));
              setTab("cards");
            }}
          />
        )}
        {tab === "quiz" && !locked && (
          <Quiz
            key={quizSeed?.key ?? 0}
            seed={quizSeed}
            profile={profile}
            progress={progress}
            onFinish={(t, s, n) => {
              addTopic(t);
              addQuiz(t, s, n);
            }}
          />
        )}
        {tab === "cards" && !locked && <Flashcards key={cardSeed?.key ?? 0} seed={cardSeed} profile={profile} progress={progress} onTopic={addTopic} />}
        {tab === "practice" && !locked && (
          <Practice
            key={practiceSeed?.key ?? 0}
            seed={practiceSeed}
            profile={profile}
            progress={progress}
            onFinish={(t, sc, n) => {
              addTopic(t);
              addQuiz(t, sc, n);
            }}
            onAsk={(prompt) => {
              newChat(prompt);
              setTab("learn");
            }}
          />
        )}
        {tab === "settings" && (
          <Settings
            user={user}
            billing={billing}
            profile={profile}
            progress={progress}
            notes={notes}
            onSave={setProfile}
            onResetProgress={learner.resetProgress}
            onEraseAll={learner.eraseAll}
          />
        )}
        {tab === "me" && (
          <div className="mx-auto max-w-3xl space-y-5 px-5 py-8">
            <WeeklyReport
              profile={profile}
              progress={progress}
              notes={notes}
              onPractise={(topic) => {
                setPracticeSeed({ key: Date.now(), topic: topic.replace(/^[^:]+:\s*/, "") });
                setTab("practice");
              }}
            />
            <section className="rounded-3xl border border-line bg-paper p-6">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="font-serif text-2xl font-semibold">{profile.name}</h2>
                  <p className="text-sm text-muted">
                    {[profile.grade, profile.board, profile.school, profile.level, `${profile.pace} pace`, profile.language].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <button onClick={() => setTab("settings")} className="rounded-xl border border-line px-4 py-2 text-sm font-semibold">Edit</button>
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

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Stat label="Topics explored" value={progress.topics.length} />
              <Stat label="Notes written" value={notes.length} />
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

            <p className="text-center text-xs text-muted">Amma uses your profile, notes and this history to tailor every answer. Manage your data in Settings.</p>
          </div>
        )}
      </main>

      {/* Phone bottom bar: big, labelled buttons within thumb reach. */}
      <nav className="border-t border-line bg-paper pb-safe sm:hidden" aria-label="Sections">
        <div className="grid grid-cols-5">
          {BOTTOM.map((id) => {
            const t = tabInfo(id);
            const on = tab === id && !moreOpen;
            return (
              <button
                key={id}
                onClick={() => (setTab(id), setMoreOpen(false))}
                aria-current={on ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition active:scale-95 ${on ? "text-terracotta" : "text-muted"}`}
              >
                <span className={`rounded-full px-3 py-0.5 text-xl leading-7 ${on ? "bg-terracotta/10" : ""}`}>{t.icon}</span>
                {t.label}
              </button>
            );
          })}
          <button
            onClick={() => setMoreOpen((o) => !o)}
            aria-expanded={moreOpen}
            className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition active:scale-95 ${
              moreOpen || MORE.some((m) => m.id === tab) ? "text-terracotta" : "text-muted"
            }`}
          >
            <span className={`rounded-full px-3 py-0.5 text-xl leading-7 ${moreOpen || MORE.some((m) => m.id === tab) ? "bg-terracotta/10" : ""}`}>☰</span>
            More
          </button>
        </div>
      </nav>

      {moreOpen && (
        <div className="fixed inset-0 z-40 flex items-end bg-ink/30 sm:hidden" onClick={() => setMoreOpen(false)}>
          <div className="w-full animate-[fadeUp_.2s_ease-out] rounded-t-3xl bg-paper p-4 pb-safe-3 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line" />
            <div className="grid grid-cols-2 gap-3">
              {MORE.map((m) => {
                const t = tabInfo(m.id);
                return (
                  <button
                    key={m.id}
                    onClick={() => (setTab(m.id), setMoreOpen(false))}
                    className={`rounded-2xl border p-4 text-left transition active:scale-[0.98] ${tab === m.id ? "border-terracotta bg-terracotta/5" : "border-line bg-cream"}`}
                  >
                    <span className="text-2xl">{t.icon}</span>
                    <span className="mt-1 block font-semibold">{t.label}</span>
                    <span className="block text-xs text-muted">{m.hint}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {historyOpen && (
        <div className="fixed inset-0 z-40 flex justify-end bg-ink/30" onClick={() => setHistoryOpen(false)}>
          <aside className="flex h-full w-full max-w-sm flex-col bg-paper shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center border-b border-line p-4">
              <h2 className="font-serif text-xl font-semibold">Past chats</h2>
              <button onClick={() => setHistoryOpen(false)} className="ml-auto text-xl text-muted" aria-label="Close">✕</button>
            </div>
            {historyErr && <p className="px-4 pt-3 text-sm text-terracotta">{historyErr}</p>}
            <div className="flex-1 overflow-y-auto">
              <History
                kind="chats"
                refresh={historyVersion}
                empty="No saved chats yet. Your conversations with Amma are saved here automatically."
                onOpen={async (id) => {
                  try {
                    const saved = await getSaved<SavedChat>("chats", id);
                    setChat((c) => ({ key: c.key + 1, id: saved.id, initial: saved.data.messages }));
                    setHistoryErr("");
                    setHistoryOpen(false);
                    setTab("learn");
                  } catch (e) {
                    setHistoryErr(e instanceof Error ? e.message : "Couldn't open that chat.");
                  }
                }}
                onDeleted={(id) => id === chat.id && newChat()}
              />
            </div>
            <p className="border-t border-line p-3 text-xs text-muted">Your latest 50 chats are saved to your account and appear on every device.</p>
          </aside>
        </div>
      )}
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
