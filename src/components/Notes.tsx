"use client";
import { useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { NOTE_BODY_MAX, type Note, type Profile } from "@/lib/profile";
import type { NotesSync } from "@/lib/store";
import Logo from "@/components/Logo";

type Props = {
  notes: Note[];
  sync: NotesSync;
  profile: Profile;
  addNote: (subject?: string) => string;
  updateNote: (id: string, patch: Partial<Omit<Note, "id">>) => void;
  deleteNote: (id: string) => void;
  onAsk: (n: Note) => void;
  onQuiz: (n: Note) => void;
  onCards: (n: Note) => void;
};

const when = (t: number) =>
  new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function Notes({ notes, sync, profile, addNote, updateNote, deleteNote, onAsk, onQuiz, onCards }: Props) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState("");
  const [preview, setPreview] = useState(false);

  const subjects = useMemo(() => [...new Set(notes.map((n) => n.subject).filter(Boolean))].sort(), [notes]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...notes]
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .filter((n) => (!subject || n.subject === subject) && (!q || `${n.title} ${n.body} ${n.subject}`.toLowerCase().includes(q)));
  }, [notes, query, subject]);
  const open = notes.find((n) => n.id === openId) ?? null;

  const create = () => {
    setOpenId(addNote(subject));
    setPreview(false);
  };

  return (
    <div className="mx-auto flex h-full max-w-6xl">
      {/* List */}
      <aside className={`${open ? "hidden md:flex" : "flex"} w-full flex-col border-line md:w-80 md:shrink-0 md:border-r`}>
        <div className="space-y-3 border-b border-line p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl font-semibold">My notes</h2>
            <button onClick={create} className="rounded-full bg-terracotta px-4 py-1.5 text-sm font-semibold text-white">＋ New</button>
          </div>
          <SyncStatus sync={sync} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notes…"
            className="w-full rounded-xl border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-saffron"
          />
          {subjects.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {["", ...subjects].map((s) => (
                <button
                  key={s || "all"}
                  onClick={() => setSubject(s)}
                  className={`rounded-full border px-2.5 py-1 text-xs ${subject === s ? "border-terracotta bg-terracotta text-white" : "border-line bg-paper"}`}
                >
                  {s || "All"}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="flex-1 overflow-y-auto">
          {notes.length === 0 ? (
            <div className="p-6 text-center text-sm text-muted">
              <div className="text-4xl">📒</div>
              <p className="mt-2 font-semibold text-ink">Your notebook is empty</p>
              <p className="mt-1">Write class notes, formulas, or anything you want to remember. Amma reads them, so you can ask about them anytime.</p>
              <button onClick={create} className="mt-4 rounded-xl bg-terracotta px-4 py-2 font-semibold text-white">Write your first note</button>
            </div>
          ) : shown.length === 0 ? (
            <p className="p-6 text-center text-sm text-muted">No notes match.</p>
          ) : (
            <ul>
              {shown.map((n) => (
                <li key={n.id}>
                  <button
                    onClick={() => {
                      setOpenId(n.id);
                      setPreview(Boolean(n.body));
                    }}
                    className={`block w-full border-b border-line px-4 py-3 text-left transition hover:bg-paper ${openId === n.id ? "bg-paper" : ""}`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="flex-1 truncate font-semibold">{n.title || "Untitled note"}</span>
                      {n.subject && <span className="shrink-0 rounded-full bg-saffron/15 px-2 py-0.5 text-xs">{n.subject}</span>}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-sm text-muted">{n.body || "Empty note"}</p>
                    <p className="mt-1 text-xs text-muted">{when(n.updatedAt)}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>

      {/* Editor */}
      <section className={`${open ? "flex" : "hidden md:flex"} min-w-0 flex-1 flex-col`}>
        {!open ? (
          <div className="m-auto max-w-sm p-6 text-center text-muted">
            <Logo size={72} className="mx-auto" />
            <p className="mt-3">Pick a note, or start a new one. Ask Amma about any note, or turn it into a quiz or flashcards.</p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
              <button onClick={() => setOpenId(null)} className="rounded-lg px-2 py-1 text-sm text-muted hover:text-ink md:hidden">← Notes</button>
              <div className="flex rounded-full border border-line bg-paper p-0.5 text-sm">
                {["Write", "Preview"].map((m) => (
                  <button
                    key={m}
                    onClick={() => setPreview(m === "Preview")}
                    className={`rounded-full px-3 py-1 ${preview === (m === "Preview") ? "bg-terracotta text-white" : ""}`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <div className="ml-auto flex flex-wrap gap-2">
                <ActionButton disabled={!open.body.trim()} onClick={() => onAsk(open)}>💬 Ask Amma</ActionButton>
                <ActionButton disabled={open.body.trim().length < 40} onClick={() => onQuiz(open)}>📝 Quiz me</ActionButton>
                <ActionButton disabled={open.body.trim().length < 40} onClick={() => onCards(open)}>🃏 Flashcards</ActionButton>
                <button
                  onClick={() => {
                    if (confirm(`Delete “${open.title || "Untitled note"}”?`)) {
                      deleteNote(open.id);
                      setOpenId(null);
                    }
                  }}
                  className="rounded-full border border-line px-3 py-1.5 text-sm text-terracotta hover:border-terracotta"
                  aria-label="Delete note"
                >
                  🗑
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-5 md:px-8">
              <div className="mx-auto max-w-3xl">
                <input
                  value={open.title}
                  onChange={(e) => updateNote(open.id, { title: e.target.value.slice(0, 120) })}
                  placeholder="Title"
                  className="w-full bg-transparent font-serif text-3xl font-semibold outline-none placeholder:text-line"
                />
                <input
                  value={open.subject}
                  list="note-subjects"
                  onChange={(e) => updateNote(open.id, { subject: e.target.value.slice(0, 40) })}
                  placeholder="Subject (e.g. Science)"
                  className="mt-2 w-60 rounded-full border border-line bg-paper px-3 py-1 text-sm outline-none focus:border-saffron"
                />
                <datalist id="note-subjects">
                  {[...new Set([...profile.subjects, ...subjects])].map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>

                {preview ? (
                  <div className="prose-amma mt-5 min-h-60">
                    {open.body ? <ReactMarkdown remarkPlugins={[remarkGfm]}>{open.body}</ReactMarkdown> : <p className="text-muted">Nothing written yet.</p>}
                  </div>
                ) : (
                  <textarea
                    autoFocus={!open.body}
                    value={open.body}
                    maxLength={NOTE_BODY_MAX}
                    onChange={(e) => updateNote(open.id, { body: e.target.value })}
                    placeholder={"Type your notes here…\n\nTip: use # for headings, - for lists, **bold** for key words."}
                    className="mt-5 min-h-[50vh] w-full resize-none rounded-2xl border border-line bg-paper p-4 leading-relaxed outline-none focus:border-saffron"
                  />
                )}
                <p className="mt-2 text-xs text-muted">
                  {sync === "local" ? "Saved on this device" : sync === "error" ? "Saved on this device, not yet in your account" : "Saved to your account"} · {open.body.trim() ? open.body.trim().split(/\s+/).length : 0} words · {when(open.updatedAt)}
                </p>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function SyncStatus({ sync }: { sync: NotesSync }) {
  const label = {
    local: "📱 Saved on this device",
    syncing: "☁️ Saving to your account…",
    saved: "☁️ Saved to your account, on every device",
    error: "⚠️ Couldn't reach your account. Saved here; retrying…",
  }[sync];
  return <p className={`text-xs ${sync === "error" ? "text-terracotta" : "text-muted"}`}>{label}</p>;
}

function ActionButton({ disabled, onClick, children }: { disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      disabled={disabled}
      onClick={onClick}
      className="rounded-full border border-line bg-paper px-3 py-1.5 text-sm font-semibold transition hover:border-saffron disabled:opacity-40"
    >
      {children}
    </button>
  );
}
