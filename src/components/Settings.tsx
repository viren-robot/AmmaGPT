"use client";
import { signOutAction } from "@/app/actions";
import type { Note, Profile, Progress } from "@/lib/profile";
import { type Billing, SubscriptionCard } from "./Billing";
import Referral from "./Referral";
import type { SessionUser } from "./LearnApp";
import ProfileForm from "./Onboarding";

type Props = {
  user: SessionUser;
  billing: Billing;
  profile: Profile;
  progress: Progress;
  notes: Note[];
  onSave: (p: Profile) => void;
  onResetProgress: () => void;
  onEraseAll: () => void;
};

export default function Settings({ user, billing, profile, progress, notes, onSave, onResetProgress, onEraseAll }: Props) {
  const download = () => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), profile, progress, notes }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ammagpt-${profile.name.toLowerCase().replace(/\s+/g, "-") || "data"}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-5 py-8">
      <h1 className="font-serif text-3xl font-semibold">Settings</h1>

      <section className="flex items-center gap-4 rounded-3xl border border-line bg-paper p-6">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-saffron/20 text-xl font-semibold">
          {user.image ? (
            // eslint-disable-next-line @next/next/no-img-element -- small avatar from Google
            <img src={user.image} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
          ) : (
            (user.name || "?").charAt(0).toUpperCase()
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{user.name || "Signed in"}</p>
          <p className="truncate text-sm text-muted">{user.email ? `${user.email} · Google account` : "Google account"}</p>
        </div>
        <form action={signOutAction}>
          <button className="rounded-xl border border-line px-4 py-2 text-sm font-semibold hover:border-terracotta">Sign out</button>
        </form>
      </section>

      <SubscriptionCard billing={billing} />
      {billing.access.enabled && <Referral />}

      <p className="text-sm text-muted">Amma uses everything below to tailor lessons, quizzes and flashcards to you.</p>
      <ProfileForm initial={profile} mode="settings" onDone={onSave} />

      <section className="space-y-4 rounded-3xl border border-line bg-paper p-6">
        <h2 className="font-serif text-xl font-semibold">Your data</h2>
        <p className="text-sm text-muted">
          Your settings, progress, {notes.length} note{notes.length === 1 ? "" : "s"}, chats and MUN drafts are saved to your account, so they appear on any device you sign in on. Download a copy to keep a backup. Erasing everything deletes all of it from your account and this device.
        </p>
        <div className="flex flex-wrap gap-2">
          <button onClick={download} className="rounded-xl border border-line px-4 py-2 text-sm font-semibold hover:border-saffron">⬇ Download my data</button>
          <button
            onClick={() => confirm("Clear your quiz history and studied topics? Notes and settings stay.") && onResetProgress()}
            className="rounded-xl border border-line px-4 py-2 text-sm font-semibold hover:border-terracotta"
          >
            Clear progress
          </button>
          <button
            onClick={() => confirm("Erase your settings, progress AND all notes from this browser? This can't be undone.") && onEraseAll()}
            className="rounded-xl border border-terracotta px-4 py-2 text-sm font-semibold text-terracotta"
          >
            Erase everything
          </button>
        </div>
      </section>
    </div>
  );
}
