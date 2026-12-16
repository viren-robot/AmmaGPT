"use client";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Note, Profile, Progress } from "@/lib/profile";
import Logo from "@/components/Logo";
import { connectorOfTool } from "@/lib/connectors";
import { putSaved } from "@/lib/saved-client";

export type SavedChat = { messages: UIMessage[] };

/** Keeps a saved chat small: text only, the latest 100 messages, under ~250 KB. */
function forSaving(messages: UIMessage[]): UIMessage[] {
  let out = messages
    .map((m) => ({ ...m, parts: m.parts.filter((p) => p.type === "text") }))
    .filter((m) => m.parts.length)
    .slice(-100);
  while (out.length > 2 && JSON.stringify(out).length > 250_000) out = out.slice(2);
  return out;
}

/** Server errors arrive as JSON text ({"error": "…"}); show just the friendly message. */
function readableError(message: string) {
  try {
    const e = JSON.parse(message) as { error?: string };
    if (e.error) return e.error;
  } catch {}
  return message.startsWith("Amma") || message.startsWith("You") ? message : `Something went wrong: ${message}`;
}

const titleOf = (messages: UIMessage[]) => {
  const first = messages.find((m) => m.role === "user")?.parts.find((p) => p.type === "text");
  return (first && "text" in first ? first.text : "Chat").replace(/\s+/g, " ").slice(0, 80);
};

export default function Chat({
  chatId,
  initialMessages,
  onSaved,
  profile,
  progress,
  notes,
  initialPrompt,
  onTopic,
}: {
  /** This conversation's id: it is saved to the account under this id. */
  chatId: string;
  /** Messages of a saved conversation being reopened. */
  initialMessages?: UIMessage[];
  /** Called after the conversation is saved, so the history list can refresh. */
  onSaved?: () => void;
  profile: Profile;
  progress: Progress;
  notes: Note[];
  /** Sent automatically when the chat opens (e.g. "Ask Amma about this note"). */
  initialPrompt?: string;
  onTopic: (t: string) => void;
}) {
  const transport = useMemo(() => new DefaultChatTransport({ api: "/api/chat" }), []);
  const { messages, sendMessage, status, error, stop } = useChat({ id: chatId, messages: initialMessages, transport });
  const [saveError, setSaveError] = useState("");

  // Save the conversation to the account each time Amma finishes a reply.
  const lastSaved = useRef(initialMessages?.length ?? 0);
  useEffect(() => {
    const last = messages.at(-1);
    if (status !== "ready" || !last || last.role !== "assistant" || messages.length === lastSaved.current) return;
    lastSaved.current = messages.length;
    const toSave = forSaving(messages);
    putSaved<SavedChat>("chats", { id: chatId, title: titleOf(toSave), updatedAt: Date.now(), data: { messages: toSave } })
      .then(() => {
        setSaveError("");
        onSaved?.();
      })
      .catch((e: Error) => setSaveError(e.message));
  }, [status, messages, chatId, onSaved]);
  const [input, setInput] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  // The text box grows with what's typed, up to about five lines.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [input]);
  const busy = status === "submitted" || status === "streaming";

  useEffect(() => {
    // Scroll only the chat area (scrollIntoView would also scroll the page on phones and hide the top bar).
    const el = scroller.current;
    if (el && messages.length) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages]);

  // A prompt handed over from elsewhere (the chat is re-keyed for each one).
  const sentInitial = useRef(false);
  useEffect(() => {
    if (initialPrompt && !sentInitial.current) {
      sentInitial.current = true;
      onTopic(initialPrompt.slice(0, 80));
      sendMessage({ text: initialPrompt }, { body: { profile, progress, notes } });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- send once
  }, []);

  const send = (text: string) => {
    const t = text.trim();
    if (!t || busy) return;
    if (messages.length === 0) onTopic(t.slice(0, 80));
    // Send the latest profile + progress with every message so answers stay personalised.
    sendMessage({ text: t }, { body: { profile, progress, notes } });
    setInput("");
  };

  /** One-tap replies shown under Amma's latest answer. */
  const followUps = [
    { label: "🙂 Simpler, please", text: "Can you explain that more simply?" },
    { label: "🌟 Give an example", text: "Can you give me another example?" },
    { label: "📝 Quiz me", text: "Ask me 3 quick questions on this, one at a time." },
    { label: "✅ Got it, what next?", text: "I understood. What should I learn next on this topic?" },
  ];
  const lastId = messages.at(-1)?.role === "assistant" ? messages.at(-1)!.id : null;
  const copy = (id: string, text: string) =>
    navigator.clipboard.writeText(text).then(() => {
      setCopied(id);
      setTimeout(() => setCopied(null), 1500);
    });

  const fav = profile.interests[0];
  const latest = [...notes].sort((a, b) => b.updatedAt - a.updatedAt).find((n) => n.body.trim());
  const starters = [
    latest ? `Explain my note “${latest.title || "Untitled"}” in simple words` : `Explain photosynthesis${fav ? ` using ${fav}` : ""}`,
    "Make me a 20-minute study plan for today",
    progress.topics.length ? `Help me revise ${progress.topics.at(-1)}` : "Teach me something fun I don't know",
    "I'm stuck on a problem — can you guide me without giving the answer?",
  ];

  return (
    <div className="flex h-full flex-col">
      <div ref={scroller} className="flex-1 overflow-y-auto px-3 py-5 sm:px-4 sm:py-6">
        <div className="mx-auto max-w-3xl space-y-5">
          {messages.length === 0 && (
            <div className="py-8 text-center">
              <Logo size={80} className="mx-auto" />
              <h2 className="mt-3 font-serif text-2xl font-semibold sm:text-3xl">What shall we learn today, {profile.name}?</h2>
              <p className="mt-2 text-muted">
                I&apos;ll explain things the {profile.style.toLowerCase()} way, at a {profile.pace.toLowerCase()} pace.
                {notes.length > 0 && ` I can also see your ${notes.length} note${notes.length === 1 ? "" : "s"}.`}
              </p>
              <div className="mt-6 grid gap-2 sm:grid-cols-2">
                {starters.map((s) => (
                  <button key={s} onClick={() => send(s)} className="rounded-2xl border border-line bg-paper p-3.5 text-left text-sm transition hover:border-saffron active:scale-[0.98]">
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m) => {
            const text = m.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
            return (
              <div key={m.id} className={`flex gap-2 sm:gap-3 ${m.role === "user" ? "justify-end" : ""}`}>
                {m.role !== "user" && <Logo size={32} className="mt-1 shrink-0" />}
                <div className={`min-w-0 max-w-[88%] sm:max-w-[85%] ${m.role === "user" ? "" : "flex-1"}`}>
                  <div
                    className={`rounded-2xl px-4 py-2.5 ${m.role === "user" ? "bg-terracotta text-white" : "prose-amma border border-line bg-paper"}`}
                  >
                    {m.parts.map((part, i) =>
                      part.type === "dynamic-tool" ? (
                        <p key={i} className="not-prose my-1 inline-block rounded-full bg-saffron/15 px-2.5 py-0.5 text-xs font-semibold text-muted">
                          🔌 {part.state === "output-available" ? "Used" : part.state === "output-error" ? "Couldn't use" : "Using"} {connectorOfTool(part.toolName)?.name ?? "a connected app"}
                        </p>
                      ) : part.type === "text" ? (
                        m.role === "user" ? (
                          <p key={i} className="whitespace-pre-wrap">{part.text}</p>
                        ) : (
                          <ReactMarkdown key={i} remarkPlugins={[remarkGfm]}>{part.text}</ReactMarkdown>
                        )
                      ) : null,
                    )}
                  </div>
                  {m.role === "assistant" && text && !(busy && m.id === lastId) && (
                    <button onClick={() => copy(m.id, text)} className="mt-1 px-1 text-xs font-semibold text-muted hover:text-ink">
                      {copied === m.id ? "Copied ✓" : "Copy"}
                    </button>
                  )}
                  {m.id === lastId && !busy && (
                    <div className="no-scrollbar -mx-1 mt-2 flex gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap">
                      {followUps.map((f) => (
                        <button
                          key={f.label}
                          onClick={() => send(f.text)}
                          className="shrink-0 rounded-full border border-line bg-cream px-3 py-2 text-sm font-semibold transition hover:border-saffron active:scale-95"
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          {status === "submitted" && <div className="pl-11 text-sm text-muted">Amma is thinking…</div>}
          {error && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{readableError(error.message)}</div>}
          {saveError && <div className="text-center text-xs text-terracotta">This chat couldn&apos;t be saved to your account: {saveError}</div>}
        </div>
      </div>

      <form
        className="border-t border-line bg-cream/80 px-3 py-2.5 backdrop-blur sm:px-4 sm:py-3"
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        <div className="mx-auto flex max-w-3xl items-end gap-2">
          <textarea
            ref={box}
            rows={1}
            enterKeyHint="send"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              // On phones Enter makes a new line (the Send button sends); on computers Enter sends.
              if (e.key === "Enter" && !e.shiftKey && !window.matchMedia("(pointer: coarse)").matches) {
                e.preventDefault();
                send(input);
              }
            }}
            placeholder="Ask Amma anything…"
            className="min-w-0 flex-1 resize-none rounded-2xl border border-line bg-paper px-4 py-3 text-base outline-none focus:border-saffron"
          />
          {busy ? (
            <button type="button" onClick={stop} className="h-12 rounded-2xl border border-line px-5 font-semibold">Stop</button>
          ) : (
            <button disabled={!input.trim()} aria-label="Send" className="h-12 rounded-2xl bg-terracotta px-5 font-semibold text-white transition active:scale-95 disabled:opacity-40">Send</button>
          )}
        </div>
      </form>
    </div>
  );
}
