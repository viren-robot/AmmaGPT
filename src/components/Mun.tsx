"use client";
import { useEffect, useRef, useState } from "react";
import type { MunResult } from "@/app/api/mun/route";
import { postJSON } from "@/lib/api";
import type { Profile, Progress } from "@/lib/profile";
import { getSaved, newSavedId, putSaved } from "@/lib/saved-client";
import History from "./History";
import Making from "./Making";

type MunDraft = { committee: string; country: string; agenda: string; seconds: number; stance: string; result: MunResult; speech: string };

const COMMITTEES = ["UN General Assembly (GA)", "Security Council (UNSC)", "Human Rights Council (UNHRC)", "DISEC", "SOCHUM", "ECOSOC", "WHO", "UNEP", "UNICEF", "UNESCO", "UN Women", "Lok Sabha"];
const LENGTHS = [60, 90, 120, 180];
const PDF_MAX = 3 * 1024 * 1024;
const TEXT_MAX = 60_000;

const input = "w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 outline-none focus:border-saffron";

type Guide = { name: string; pdf?: string; text?: string } | null;

function readGuide(file: File): Promise<Guide> {
  return new Promise((resolve, reject) => {
    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    const isText = file.type.startsWith("text/") || /\.(txt|md)$/i.test(file.name);
    if (!isPdf && !isText) return reject(new Error("Please upload a PDF or a .txt file. For Word documents, choose File → Save as PDF first."));
    if (isPdf && file.size > PDF_MAX) return reject(new Error("That PDF is over 3 MB. Try a smaller file, or paste the important parts as text."));
    const r = new FileReader();
    r.onerror = () => reject(new Error("Couldn't read that file."));
    if (isPdf) {
      r.onload = () => resolve({ name: file.name, pdf: String(r.result).split(",")[1] });
      r.readAsDataURL(file);
    } else {
      r.onload = () => resolve({ name: file.name, text: String(r.result).slice(0, TEXT_MAX) });
      r.readAsText(file);
    }
  });
}

/** Plain-text version of the resolution, laid out the way MUN chairs expect. */
function resolutionText(r: MunResult["resolution"]) {
  const pre = r.preambulatory.map((c) => `${c.phrase} ${c.text.replace(/[,;.]\s*$/, "")},`);
  const ops = r.operative.map((c, i) => {
    const last = i === r.operative.length - 1;
    const subs = c.subclauses.map((s, k) => `    ${String.fromCharCode(97 + k)}) ${s.replace(/[,;.]\s*$/, "")}${k === c.subclauses.length - 1 ? "" : ","}`);
    return `${i + 1}. ${c.phrase} ${c.text.replace(/[,;.:]\s*$/, "")}${subs.length ? ":" : last ? "." : ";"}${subs.length ? `\n${subs.join("\n")}${last ? "." : ";"}` : ""}`;
  });
  return [
    `Committee: ${r.committee}`,
    `Topic: ${r.topic}`,
    `Sponsors: ${r.sponsors.join(", ")}`,
    `Signatories: ${r.signatories.join(", ")}`,
    "",
    `The ${r.committee},`,
    "",
    ...pre,
    "",
    ...ops,
  ].join("\n");
}

function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      onClick={() => navigator.clipboard.writeText(text).then(() => (setDone(true), setTimeout(() => setDone(false), 1500)))}
      className="rounded-full border border-line bg-paper px-3 py-1.5 text-sm font-semibold hover:border-saffron"
    >
      {done ? "Copied ✓" : label}
    </button>
  );
}

function PracticeTimer({ target }: { target: number }) {
  const [start, setStart] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (start === null) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [start]);
  const secs = start === null ? 0 : Math.max(0, Math.floor((now - start) / 1000));
  const over = secs > target;
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-line bg-cream px-4 py-2 text-sm">
      <span className={`font-mono text-lg tabular-nums ${over ? "text-terracotta" : ""}`}>
        {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, "0")}
      </span>
      <span className="text-muted">/ {Math.floor(target / 60)}:{String(target % 60).padStart(2, "0")}</span>
      <button
        onClick={() => {
          const t = Date.now();
          setNow(t);
          setStart(start === null ? t : null);
        }}
        className="ml-auto rounded-full bg-terracotta px-3 py-1 font-semibold text-white"
      >
        {start === null ? "▶ Practise out loud" : "■ Stop"}
      </button>
    </div>
  );
}

export default function Mun({ profile, progress, onTopic }: { profile: Profile; progress: Progress; onTopic: (t: string) => void }) {
  const [committee, setCommittee] = useState("");
  const [country, setCountry] = useState("");
  const [agenda, setAgenda] = useState("");
  const [seconds, setSeconds] = useState(90);
  const [stance, setStance] = useState("");
  const [guide, setGuide] = useState<Guide>(null);
  const [paste, setPaste] = useState(false);
  const [pasted, setPasted] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [result, setResult] = useState<MunResult | null>(null);
  const [view, setView] = useState<"speech" | "resolution" | "prep">("speech");
  const [speech, setSpeech] = useState("");
  const [draftId, setDraftId] = useState<string | null>(null);
  const [savedNote, setSavedNote] = useState("");
  const [listVersion, setListVersion] = useState(0);

  // Save the current draft to the account (debounced while the speech is being edited).
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const saveDraft = (id: string, d: MunDraft, delay = 0) => {
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      putSaved<MunDraft>("mun", { id, title: `${d.country} · ${d.committee}: ${d.agenda}`.slice(0, 120), updatedAt: Date.now(), data: d })
        .then(() => {
          setSavedNote("Saved to your account ✓");
          setListVersion((v) => v + 1);
        })
        .catch((e: Error) => setSavedNote(`Not saved to your account: ${e.message}`));
    }, delay);
  };
  const draftNow = (over: Partial<MunDraft> = {}): MunDraft | null =>
    result ? { committee, country, agenda, seconds, stance, result, speech, ...over } : null;

  const generate = async () => {
    setErr("");
    setLoading(true);
    try {
      const g = paste ? (pasted.trim() ? { name: "Pasted research guide", text: pasted.slice(0, TEXT_MAX) } : null) : guide;
      const r = await postJSON<MunResult>("/api/mun", {
        committee, country, agenda, speechSeconds: seconds, stance, profile, progress,
        guideName: g?.name ?? "", guidePdf: g?.pdf, guideText: g?.text,
      });
      setResult(r);
      setSpeech(r.speech.text);
      setView("speech");
      const id = newSavedId();
      setDraftId(id);
      saveDraft(id, { committee, country, agenda, seconds, stance, result: r, speech: r.speech.text });
      onTopic(`MUN: ${agenda}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <Making what="your MUN speech and resolution" topic={`${country} · ${committee}`} />;

  if (result) {
    const words = speech.trim() ? speech.trim().split(/\s+/).length : 0;
    const res = resolutionText(result.resolution);
    return (
      <div className="mx-auto max-w-3xl px-5 py-6">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <button onClick={() => setResult(null)} className="text-sm text-muted hover:text-ink">← Edit details</button>
          <span className="ml-auto text-sm text-muted">{country} · {committee}</span>
          {savedNote && <span className={`w-full text-right text-xs ${savedNote.startsWith("Not") ? "text-terracotta" : "text-muted"}`}>{savedNote}</span>}
        </div>
        <div className="mb-5 flex rounded-full border border-line bg-paper p-0.5 text-sm font-semibold">
          {(["speech", "resolution", "prep"] as const).map((v) => (
            <button key={v} onClick={() => setView(v)} className={`flex-1 rounded-full px-3 py-1.5 ${view === v ? "bg-terracotta text-white" : ""}`}>
              {v === "speech" ? "🎤 Speech" : v === "resolution" ? "📜 Resolution" : "🧠 Prep"}
            </button>
          ))}
        </div>

        {view === "speech" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-serif text-2xl font-semibold">{result.speech.title}</h2>
              <div className="ml-auto"><CopyButton text={speech} /></div>
            </div>
            <PracticeTimer target={seconds} />
            <textarea
              value={speech}
              onChange={(e) => {
                setSpeech(e.target.value);
                const d = draftNow({ speech: e.target.value });
                if (draftId && d) {
                  setSavedNote("Saving…");
                  saveDraft(draftId, d, 1200);
                }
              }}
              className="min-h-[50vh] w-full rounded-2xl border border-line bg-paper p-4 leading-relaxed outline-none focus:border-saffron"
            />
            <p className="text-xs text-muted">
              {words} words · about {Math.round((words / 130) * 60)} seconds aloud. Edit it freely and put it in your own words; that&apos;s what makes it yours.
            </p>
          </div>
        )}

        {view === "resolution" && (
          <div className="space-y-3">
            <div className="flex items-center"><h2 className="font-serif text-2xl font-semibold">Draft resolution</h2><div className="ml-auto"><CopyButton text={res} /></div></div>
            <article className="space-y-3 rounded-2xl border border-line bg-paper p-5 font-serif leading-relaxed">
              <div className="text-sm">
                <p><b>Committee:</b> {result.resolution.committee}</p>
                <p><b>Topic:</b> {result.resolution.topic}</p>
                <p><b>Sponsors:</b> {result.resolution.sponsors.join(", ")}</p>
                <p><b>Signatories:</b> {result.resolution.signatories.join(", ")}</p>
              </div>
              <p className="font-semibold">The {result.resolution.committee},</p>
              {result.resolution.preambulatory.map((c, i) => (
                <p key={i}><i>{c.phrase}</i> {c.text.replace(/[,;.]\s*$/, "")},</p>
              ))}
              <ol className="list-decimal space-y-2 pl-6">
                {result.resolution.operative.map((c, i) => {
                  const last = i === result.resolution.operative.length - 1;
                  return (
                    <li key={i}>
                      <u>{c.phrase}</u> {c.text.replace(/[,;.:]\s*$/, "")}{c.subclauses.length ? ":" : last ? "." : ";"}
                      {c.subclauses.length > 0 && (
                        <ol className="mt-1 list-[lower-alpha] pl-6">
                          {c.subclauses.map((s, k) => (
                            <li key={k}>{s.replace(/[,;.]\s*$/, "")}{k === c.subclauses.length - 1 ? (last ? "." : ";") : ","}</li>
                          ))}
                        </ol>
                      )}
                    </li>
                  );
                })}
              </ol>
            </article>
            <p className="text-xs text-muted">A starting draft to work on with your bloc. Check every fact against your research before you submit.</p>
          </div>
        )}

        {view === "prep" && (
          <div className="space-y-5">
            <section className="rounded-2xl border border-line bg-paper p-5">
              <h3 className="font-serif text-lg font-semibold">Key facts from your guide</h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{result.keyFacts.map((f, i) => <li key={i}>{f}</li>)}</ul>
            </section>
            <section className="rounded-2xl border border-line bg-paper p-5">
              <h3 className="font-serif text-lg font-semibold">Points of information to expect</h3>
              <div className="mt-2 space-y-3">
                {result.pois.map((p, i) => (
                  <details key={i} className="rounded-xl border border-line bg-cream p-3 text-sm">
                    <summary className="cursor-pointer font-semibold">{p.question}</summary>
                    <p className="mt-2 text-muted">{p.answer}</p>
                  </details>
                ))}
              </div>
            </section>
            <section className="rounded-2xl border border-line bg-paper p-5">
              <h3 className="font-serif text-lg font-semibold">Make it yours</h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{result.practiceTips.map((t, i) => <li key={i}>{t}</li>)}</ul>
            </section>
          </div>
        )}
      </div>
    );
  }

  const ready = committee.trim() && country.trim() && agenda.trim();
  return (
    <div className="mx-auto max-w-2xl px-5 py-8">
      <h2 className="font-serif text-3xl font-semibold">MUN mode 🌍</h2>
      <p className="mt-1 text-muted">Upload your research guide. Amma drafts your opening speech and a resolution, then helps you prepare for debate.</p>
      <div className="mt-6 space-y-4 rounded-3xl border border-line bg-paper p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Committee *</span>
            <input className={input} list="committees" value={committee} onChange={(e) => setCommittee(e.target.value)} placeholder="e.g. UNHRC" maxLength={120} />
            <datalist id="committees">{COMMITTEES.map((c) => <option key={c} value={c} />)}</datalist>
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Your country *</span>
            <input className={input} value={country} onChange={(e) => setCountry(e.target.value)} placeholder="e.g. India" maxLength={80} />
          </label>
        </div>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">Agenda *</span>
          <input className={input} value={agenda} onChange={(e) => setAgenda(e.target.value)} placeholder="e.g. Addressing the humanitarian impact of climate migration" maxLength={300} />
        </label>
        <div>
          <span className="mb-1 block text-sm font-semibold">Research guide</span>
          <div className="mb-2 flex gap-2 text-sm">
            <button onClick={() => setPaste(false)} className={`rounded-full border px-3 py-1 ${!paste ? "border-terracotta bg-terracotta text-white" : "border-line"}`}>Upload file</button>
            <button onClick={() => setPaste(true)} className={`rounded-full border px-3 py-1 ${paste ? "border-terracotta bg-terracotta text-white" : "border-line"}`}>Paste text</button>
          </div>
          {paste ? (
            <textarea className={input} rows={6} value={pasted} onChange={(e) => setPasted(e.target.value)} maxLength={TEXT_MAX} placeholder="Paste your study guide or research notes here…" />
          ) : (
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-line bg-cream px-4 py-4 text-sm hover:border-saffron">
              <span className="text-2xl">📄</span>
              <span className="flex-1">{guide ? <b>{guide.name}</b> : "Choose a PDF or .txt file (up to 3 MB)"}</span>
              {guide && <button onClick={(e) => (e.preventDefault(), setGuide(null))} className="text-muted hover:text-terracotta">✕</button>}
              <input
                type="file"
                accept="application/pdf,.pdf,.txt,.md,text/plain"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) readGuide(f).then(setGuide, (x: Error) => setErr(x.message));
                }}
              />
            </label>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Speech length</span>
            <select className={input} value={seconds} onChange={(e) => setSeconds(Number(e.target.value))}>
              {LENGTHS.map((s) => <option key={s} value={s}>{s < 60 ? `${s} sec` : `${s / 60} min`.replace("1.5 min", "1 min 30 sec")}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Your ideas (optional)</span>
            <input className={input} value={stance} onChange={(e) => setStance(e.target.value)} placeholder="Points you want to make, allies, solutions…" maxLength={600} />
          </label>
        </div>
        {err && <p className="text-sm text-terracotta">{err}</p>}
        <button disabled={!ready} onClick={generate} className="w-full rounded-xl bg-terracotta py-3 font-semibold text-white transition hover:brightness-110 disabled:opacity-50">
          Write my speech &amp; resolution
        </button>
        <p className="text-center text-xs text-muted">Check your conference&apos;s rules on AI help. Use this as a draft to learn from and rewrite in your own words.</p>
      </div>

      <section className="mt-8 rounded-3xl border border-line bg-paper">
        <h3 className="border-b border-line px-5 py-3 font-serif text-lg font-semibold">My MUN drafts</h3>
        <History
          kind="mun"
          refresh={listVersion}
          empty="No saved drafts yet. Each speech and resolution you make is saved here, on every device."
          onOpen={async (id) => {
            try {
              const saved = await getSaved<MunDraft>("mun", id);
              const d = saved.data;
              setCommittee(d.committee);
              setCountry(d.country);
              setAgenda(d.agenda);
              setSeconds(d.seconds);
              setStance(d.stance);
              setResult(d.result);
              setSpeech(d.speech);
              setDraftId(saved.id);
              setSavedNote("Saved to your account ✓");
              setView("speech");
              setErr("");
            } catch (e) {
              setErr(e instanceof Error ? e.message : "Couldn't open that draft.");
            }
          }}
          onDeleted={(id) => id === draftId && setDraftId(null)}
        />
        <p className="border-t border-line px-5 py-2 text-xs text-muted">Your latest 20 drafts are kept.</p>
      </section>
    </div>
  );
}
