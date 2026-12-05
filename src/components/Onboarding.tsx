"use client";
import { useState } from "react";
import { LEVELS, PACES, STYLES, type Profile } from "@/lib/profile";

const INTEREST_IDEAS = ["Cricket", "Cooking", "Music", "Space", "Movies", "Gaming", "Animals", "Art", "Football", "Cars", "History", "Coding"];

export default function Onboarding({
  initial,
  suggestedName = "",
  onDone,
  onCancel,
}: {
  initial?: Profile | null;
  suggestedName?: string;
  onDone: (p: Profile) => void; onCancel?: () => void }) {
  const [p, setP] = useState<Profile>(
    initial ?? { name: suggestedName, age: "", level: "Beginner", style: "Stories & analogies", pace: "Steady", language: "English", interests: [], goals: "", struggles: "" },
  );
  const [custom, setCustom] = useState("");
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setP((x) => ({ ...x, [k]: v }));
  const toggleInterest = (i: string) =>
    set("interests", p.interests.includes(i) ? p.interests.filter((x) => x !== i) : [...p.interests, i].slice(0, 12));

  const input = "w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none focus:border-saffron";
  const chip = (on: boolean) =>
    `rounded-full border px-3 py-1.5 text-sm transition ${on ? "border-terracotta bg-terracotta text-white" : "border-line bg-paper hover:border-saffron"}`;

  return (
    <div className="mx-auto max-w-2xl px-5 py-10">
      <div className="mb-8 text-center">
        <div className="text-5xl">🪔</div>
        <h1 className="mt-3 font-serif text-4xl font-semibold">{initial ? "Update your profile" : "Welcome to AmmaGPT"}</h1>
        <p className="mt-2 text-muted">Tell Amma a little about yourself, so every lesson is made just for you.</p>
      </div>

      <form
        className="space-y-6 rounded-3xl border border-line bg-paper p-6 shadow-sm"
        onSubmit={(e) => {
          e.preventDefault();
          if (p.name.trim()) onDone({ ...p, name: p.name.trim() });
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">What should Amma call you?</span>
            <input className={input} required maxLength={60} value={p.name} onChange={(e) => set("name", e.target.value)} placeholder="Your name" />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Age or stage</span>
            <input className={input} maxLength={20} value={p.age} onChange={(e) => set("age", e.target.value)} placeholder="e.g. 14, Class 9, college" />
          </label>
        </div>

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
            <button type="button" key={i} className={chip(p.interests.includes(i))} onClick={() => toggleInterest(i)}>{i}</button>
          ))}
          <input
            className="rounded-full border border-dashed border-line bg-paper px-3 py-1.5 text-sm outline-none focus:border-saffron"
            placeholder="+ add your own"
            maxLength={40}
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                const v = custom.trim();
                if (v && !p.interests.includes(v)) toggleInterest(v);
                setCustom("");
              }
            }}
          />
        </Group>

        <label className="block">
          <span className="mb-1 block text-sm font-semibold">What do you want to achieve?</span>
          <textarea className={input} rows={2} maxLength={400} value={p.goals} onChange={(e) => set("goals", e.target.value)} placeholder="e.g. Ace my board exams, learn Python to build games" />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">Anything you find hard?</span>
          <textarea className={input} rows={2} maxLength={400} value={p.struggles} onChange={(e) => set("struggles", e.target.value)} placeholder="e.g. fractions, staying focused, long readings" />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">Language Amma should reply in</span>
          <input className={input} maxLength={40} value={p.language} onChange={(e) => set("language", e.target.value)} placeholder="English, Hindi, Tamil, Telugu…" />
        </label>

        <div className="flex gap-3">
          {onCancel && (
            <button type="button" onClick={onCancel} className="rounded-xl border border-line px-5 py-3 font-semibold">Cancel</button>
          )}
          <button className="flex-1 rounded-xl bg-terracotta px-5 py-3 font-semibold text-white transition hover:brightness-110">
            {initial ? "Save" : "Start learning →"}
          </button>
        </div>
        <p className="text-center text-xs text-muted">Your profile is saved to your account in this browser.</p>
      </form>
    </div>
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
