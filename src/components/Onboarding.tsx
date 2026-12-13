"use client";
import { useState } from "react";
import { BOARDS, DEFAULT_PROFILE, LEVELS, PACES, STYLES, SUBJECT_IDEAS, type Profile } from "@/lib/profile";
import Logo from "@/components/Logo";

const INTEREST_IDEAS = ["Cricket", "Cooking", "Music", "Space", "Movies", "Gaming", "Animals", "Art", "Football", "Cars", "History", "Coding"];
const GRADES = [...Array.from({ length: 12 }, (_, i) => `Class ${i + 1}`), "College", "Adult learner"];

const input = "w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none focus:border-saffron";
const chip = (on: boolean) =>
  `rounded-full border px-3 py-1.5 text-sm transition ${on ? "border-terracotta bg-terracotta text-white" : "border-line bg-paper hover:border-saffron"}`;

/** The learner's profile form: used for first-time setup and on the Settings page. */
export default function ProfileForm({
  initial,
  suggestedName = "",
  mode = "onboarding",
  onDone,
  referral,
}: {
  initial?: Profile | null;
  suggestedName?: string;
  mode?: "onboarding" | "settings";
  onDone: (p: Profile) => void;
  /** First-time setup only: lets a new learner enter a friend's referral code straight after signing in. */
  referral?: { canUse: boolean; applied: boolean; percent: number; redeem: (code: string) => Promise<void> };
}) {
  const [p, setP] = useState<Profile>(initial ?? { ...DEFAULT_PROFILE, name: suggestedName });
  const [saved, setSaved] = useState(false);
  const [code, setCode] = useState("");
  const [codeErr, setCodeErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => {
    setSaved(false);
    setP((x) => ({ ...x, [k]: v }));
  };
  const toggle = (k: "interests" | "subjects", v: string, max: number) =>
    set(k, p[k].includes(v) ? p[k].filter((x) => x !== v) : [...p[k], v].slice(0, max));

  const settings = mode === "settings";

  const form = (
    <form
      className={settings ? "space-y-6" : "space-y-6 rounded-3xl border border-line bg-paper p-6 shadow-sm"}
      onSubmit={async (e) => {
        e.preventDefault();
        if (!p.name.trim()) return;
        if (referral?.canUse && code.trim()) {
          setBusy(true);
          setCodeErr("");
          try {
            await referral.redeem(code.trim());
          } catch (x) {
            setCodeErr(x instanceof Error ? x.message : "That code didn't work.");
            setBusy(false);
            document.getElementById("ref-code-start")?.focus();
            return;
          }
          setBusy(false);
        }
        onDone({ ...p, name: p.name.trim() });
        setSaved(true);
      }}
    >
      {referral?.applied && (
        <p className="rounded-2xl bg-leaf/10 px-4 py-3 text-sm font-semibold text-leaf">🎁 Friend&apos;s code applied: {referral.percent}% off your first plan</p>
      )}
      {referral?.canUse && (
        <div className="rounded-2xl border-2 border-dashed border-leaf/40 bg-leaf/5 p-4">
          <label htmlFor="ref-code-start" className="block font-semibold">
            🎁 Got a referral code from a friend? <span className="font-normal text-muted">(optional)</span>
          </label>
          <p className="text-sm text-muted">Enter it now for {referral.percent}% off your first plan. You can skip this.</p>
          <input
            id="ref-code-start"
            value={code}
            onChange={(e) => (setCode(e.target.value.toUpperCase().slice(0, 8)), setCodeErr(""))}
            placeholder="e.g. K7MPQ2"
            autoComplete="off"
            autoCapitalize="characters"
            className={`${input} mt-2 font-mono tracking-widest uppercase`}
          />
          {codeErr && <p className="mt-1.5 text-sm text-terracotta">{codeErr} Fix it or clear the box to continue.</p>}
        </div>
      )}
      <Section title="About you" settings={settings}>
        <PrivacyNote />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name *">
            <input className={input} required maxLength={60} value={p.name} onChange={(e) => set("name", e.target.value)} placeholder="What should Amma call you?" />
          </Field>
          <Field label="Grade / class">
            <input className={input} list="grades" maxLength={30} value={p.grade} onChange={(e) => set("grade", e.target.value)} placeholder="e.g. Class 8" />
            <datalist id="grades">
              {GRADES.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
          </Field>
          <Field label="School">
            <input className={input} maxLength={100} value={p.school} onChange={(e) => set("school", e.target.value)} placeholder="Your school's name" />
          </Field>
          <Field label="Board / curriculum">
            <select className={input} value={p.board} onChange={(e) => set("board", e.target.value)}>
              <option value="">Choose…</option>
              {BOARDS.map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
          </Field>
          <Field label="Age">
            <input className={input} maxLength={20} value={p.age} onChange={(e) => set("age", e.target.value)} placeholder="e.g. 13" />
          </Field>
          <Field label="City">
            <input className={input} maxLength={60} value={p.city} onChange={(e) => set("city", e.target.value)} placeholder="e.g. Chennai" />
          </Field>
        </div>
        <Group label="Subjects you study">
          {[...new Set([...SUBJECT_IDEAS, ...p.subjects])].map((s) => (
            <button type="button" key={s} className={chip(p.subjects.includes(s))} onClick={() => toggle("subjects", s, 15)}>
              {s}
            </button>
          ))}
          <AddChip placeholder="+ add subject" onAdd={(v) => !p.subjects.includes(v) && toggle("subjects", v, 15)} />
        </Group>
      </Section>

      <Section title="How you learn" settings={settings}>
        <Group label="Your level">
          {LEVELS.map((l) => (
            <button type="button" key={l} className={chip(p.level === l)} onClick={() => set("level", l)}>{l}</button>
          ))}
        </Group>
        <Group label="How do you learn best?">
          {STYLES.map((s) => (
            <button type="button" key={s} className={chip(p.style === s)} onClick={() => set("style", s)}>{s}</button>
          ))}
        </Group>
        <Group label="Pace">
          {PACES.map((s) => (
            <button type="button" key={s} className={chip(p.pace === s)} onClick={() => set("pace", s)}>{s}</button>
          ))}
        </Group>
        <Group label="What do you love? (Amma uses these for examples)">
          {[...new Set([...INTEREST_IDEAS, ...p.interests])].map((i) => (
            <button type="button" key={i} className={chip(p.interests.includes(i))} onClick={() => toggle("interests", i, 12)}>{i}</button>
          ))}
          <AddChip placeholder="+ add your own" onAdd={(v) => !p.interests.includes(v) && toggle("interests", v, 12)} />
        </Group>
        <Field label="Language Amma should reply in">
          <input className={input} maxLength={40} value={p.language} onChange={(e) => set("language", e.target.value)} placeholder="English, Hindi, Tamil, Telugu…" />
        </Field>
      </Section>

      <Section title="Your goals" settings={settings}>
        <Field label="What do you want to achieve?">
          <textarea className={input} rows={2} maxLength={400} value={p.goals} onChange={(e) => set("goals", e.target.value)} placeholder="e.g. Ace my board exams, learn Python to build games" />
        </Field>
        <Field label="Anything you find hard?">
          <textarea className={input} rows={2} maxLength={400} value={p.struggles} onChange={(e) => set("struggles", e.target.value)} placeholder="e.g. fractions, staying focused, long readings" />
        </Field>
      </Section>

      <div className={settings ? "sticky bottom-0 -mx-1 flex items-center gap-3 bg-cream/90 px-1 py-3 backdrop-blur" : ""}>
        <button disabled={busy} className={`rounded-xl bg-terracotta px-6 py-3 font-semibold text-white transition hover:brightness-110 disabled:opacity-60 ${settings ? "" : "w-full"}`}>
          {settings ? "Save changes" : busy ? "Checking code…" : "Start learning →"}
        </button>
        {settings && saved && <span className="text-sm font-semibold text-leaf">Saved ✓</span>}
      </div>
      {!settings && <p className="text-center text-xs text-muted">You can change any of this later in Settings.</p>}
    </form>
  );

  if (settings) return form;
  return (
    <div className="mx-auto max-w-2xl px-5 py-10">
      <div className="mb-8 text-center">
        <Logo size={88} className="mx-auto" />
        <h1 className="mt-3 font-serif text-4xl font-semibold">Welcome to AmmaGPT</h1>
        <p className="mt-2 text-muted">Tell Amma a little about yourself, so every lesson is made just for you.</p>
      </div>
      {form}
    </div>
  );
}

function Section({ title, settings, children }: { title: string; settings: boolean; children: React.ReactNode }) {
  return (
    <section className={settings ? "space-y-5 rounded-3xl border border-line bg-paper p-6" : "space-y-5"}>
      <h2 className={settings ? "font-serif text-xl font-semibold" : "font-serif text-lg font-semibold text-terracotta"}>{title}</h2>
      {children}
    </section>
  );
}

function PrivacyNote() {
  return (
    <div className="flex gap-3 rounded-2xl border border-leaf/30 bg-leaf/10 px-4 py-3 text-sm">
      <span className="text-lg" aria-hidden>🔒</span>
      <p>
        <b>Your details stay with you.</b> Everything you fill in here is saved privately to your account so it works on any device you sign in on. It&apos;s
        never sold, shared or shown to anyone. When you ask Amma something, it&apos;s sent along with your question to the AI, only to
        tailor that answer. You can change or erase it anytime in Settings.
      </p>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold">{label}</span>
      {children}
    </label>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <span className="mb-2 block text-sm font-semibold">{label}</span>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function AddChip({ placeholder, onAdd }: { placeholder: string; onAdd: (v: string) => void }) {
  const [v, setV] = useState("");
  return (
    <input
      className="rounded-full border border-dashed border-line bg-paper px-3 py-1.5 text-sm outline-none focus:border-saffron"
      placeholder={placeholder}
      maxLength={40}
      value={v}
      onChange={(e) => setV(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          if (v.trim()) onAdd(v.trim());
          setV("");
        }
      }}
    />
  );
}
