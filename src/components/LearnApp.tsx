"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Paywall, TrialBanner, useBilling } from "@/components/Billing";
import Chat, { type SavedChat } from "@/components/Chat";
import History from "@/components/History";
import Flashcards from "@/components/Flashcards";
import Mun from "@/components/Mun";
import Practice from "@/components/Practice";
import WeeklyReport from "@/components/WeeklyReport";
import Notes from "@/components/Notes";
import ProfileForm from "@/components/Onboarding";
import Quiz from "@/components/Quiz";
import Settings from "@/components/Settings";
import Connectors from "@/components/Connectors";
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
  { id: "connectors", label: "Connectors", icon: "🔌" },
  { id: "settings", label: "Settings", icon: "⚙️" },
] as const;
type Tab = (typeof TABS)[number]["id"];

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
  // Sidebar: a drawer on phones (closed by default), a column on computers that can be hidden.
  const [drawer, setDrawer] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [historyVersion, setHistoryVersion] = useState(0);
  const [historyErr, setHistoryErr] = useState("");
  const bumpHistory = useCallback(() => setHistoryVersion((v) => v + 1), []);
  const newChat = (prompt?: string) => setChat((c) => ({ key: c.key + 1, id: newSavedId(), prompt }));
  const go = (t: Tab) => (setTab(t), setDrawer(false));
  // Phones: swipe right from the left edge opens the menu; swipe left closes it.
  const touch = useRef<{ x: number; y: number; edge: boolean } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touch.current = { x: t.clientX, y: t.clientY, edge: t.clientX < 28 };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const s0 = touch.current;
    touch.current = null;
    if (!s0) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - s0.x;
    const dy = Math.abs(t.clientY - s0.y);
    if (dy > 60) return;
    if (!drawer && s0.edge && dx > 60) setDrawer(true);
    else if (drawer && dx < -60) setDrawer(false);
  };
  const [quizSeed, setQuizSeed] = useState<Seed | null>(null);
  const [cardSeed, setCardSeed] = useState<Seed | null>(null);
  const [practiceSeed, setPracticeSeed] = useState<{ key: number; topic: string } | null>(null);

  // Android app: show its ad banner only during the free trial (never for paid plans or anywhere else).
  const showAds = billing.access.enabled && billing.access.state === "trial";
  useEffect(() => {
    const app = (window as unknown as { AmmaApp?: { setShowAds?: (on: boolean) => void } }).AmmaApp;
    app?.setShowAds?.(showAds);
    return () => app?.setShowAds?.(false);
  }, [showAds]);

  if (!ready) return null;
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

  const acc = billing.access;
  const planLabel = !acc.enabled ? "" : acc.state === "active" ? "Amma Plus" : acc.state === "trial" ? "Free trial" : "Trial ended";

  const sidebar = (
    <div className="flex h-full w-[min(300px,85vw)] flex-col bg-[#f4ecdf] md:w-[264px]">
      <div className="pt-safe"><div className="flex items-center gap-2 px-3 pb-2 pt-3">
        <Link href="/" className="flex min-w-0 items-center gap-2 rounded-xl px-1 py-1 hover:bg-line/50">
          <Logo size={30} />
          <span className="font-serif text-lg font-semibold">AmmaGPT</span>
        </Link>
        <button onClick={() => (setDrawer(false), setCollapsed(true))} className="ml-auto grid h-9 w-9 place-items-center rounded-xl text-muted hover:bg-line/60 hover:text-ink" title="Close sidebar" aria-label="Close sidebar">
          <SidebarIcon />
        </button>
      </div></div>
      <nav className="space-y-0.5 px-2" aria-label="Sections">
        <button onClick={() => (newChat(), go("learn"))} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-base font-semibold hover:bg-line/50 md:py-2 md:text-sm">
          <PenIcon /> New chat
        </button>
        {TOOLS.map((id) => {
          const t = tabInfo(id);
          return (
            <button
              key={id}
              onClick={() => go(id)}
              aria-current={tab === id ? "page" : undefined}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-base md:py-2 md:text-sm ${tab === id ? "bg-line/70 font-semibold" : "hover:bg-line/50"}`}
            >
              <span className="w-5 text-center">{t.icon}</span> {t.label}
            </button>
          );
        })}
      </nav>
      <div className="mt-4 min-h-0 flex-1 overflow-y-auto px-2">
        <p className="px-3 pb-1 text-xs font-semibold text-muted">Chats</p>
        {historyErr && <p className="px-3 text-xs text-terracotta">{historyErr}</p>}
        <History
          kind="chats"
          compact
          activeId={tab === "learn" ? chat.id : undefined}
          refresh={historyVersion}
          empty="Your chats with Amma will appear here."
          onOpen={async (id) => {
            try {
              const saved = await getSaved<SavedChat>("chats", id);
              setChat((c) => ({ key: c.key + 1, id: saved.id, initial: saved.data.messages }));
              setHistoryErr("");
              go("learn");
            } catch (e) {
              setHistoryErr(e instanceof Error ? e.message : "Couldn't open that chat.");
            }
          }}
          onDeleted={(id) => id === chat.id && newChat()}
        />
      </div>
      <div className="border-t border-line p-2 pb-safe">
        <UserMenu user={user} sidebar subtitle={planLabel} onSettings={() => go("settings")} />
      </div>
    </div>
  );

  return (
    <div className="flex h-dvh" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      {/* Computers: the sidebar is a column that can be hidden. */}
      {!collapsed && <aside className="hidden shrink-0 border-r border-line md:block">{sidebar}</aside>}
      {/* Phones: the same sidebar slides in over the page. */}
      {drawer && (
        <div className="fixed inset-0 z-40 bg-ink/30 md:hidden" onClick={() => setDrawer(false)}>
          <aside className="h-full w-fit animate-[slideIn_.2s_ease-out] shadow-xl" onClick={(e) => e.stopPropagation()}>{sidebar}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="pt-safe flex shrink-0 items-center gap-1 px-2 sm:px-3"><div className="flex h-14 w-full items-center gap-1">
          <button onClick={() => setDrawer(true)} className="grid h-10 w-10 place-items-center rounded-xl text-muted hover:bg-line/50 hover:text-ink md:hidden" aria-label="Open menu">
            <MenuIcon />
          </button>
          {collapsed && (
            <button onClick={() => setCollapsed(false)} className="hidden h-10 w-10 place-items-center rounded-xl text-muted hover:bg-line/50 hover:text-ink md:grid" title="Open sidebar" aria-label="Open sidebar">
              <SidebarIcon />
            </button>
          )}
          <h1 className="min-w-0 truncate px-2 font-serif text-lg font-semibold">{tab === "learn" ? "AmmaGPT" : tabInfo(tab).label}</h1>
          <button
            onClick={() => (newChat(), go("learn"))}
            className={`ml-auto h-10 w-10 place-items-center rounded-xl text-muted hover:bg-line/50 hover:text-ink ${collapsed ? "grid" : "grid md:hidden"}`}
            title="New chat"
            aria-label="New chat"
          >
            <PenIcon />
          </button>
        </div></header>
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
        {tab === "connectors" && <Connectors />}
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

      </div>
    </div>
  );
}

const TOOLS: Tab[] = ["notes", "practice", "quiz", "cards", "mun", "me", "connectors"];

function PenIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}
function SidebarIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="4" width="18" height="16" rx="3" /><path d="M9 4v16" />
    </svg>
  );
}
function MenuIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M4 7h16M4 12h16M4 17h10" />
    </svg>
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
