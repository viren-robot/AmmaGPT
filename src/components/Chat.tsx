"use client";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Note, Profile, Progress } from "@/lib/profile";

export default function Chat({
  profile,
  progress,
  notes,
  initialPrompt,
  onTopic,
}: {
  profile: Profile;
  progress: Progress;
  notes: Note[];
  /** Sent automatically when the chat opens (e.g. "Ask Amma about this note"). */
  initialPrompt?: string;
  onTopic: (t: string) => void;
}) {
  const transport = useMemo(() => new DefaultChatTransport({ api: "/api/chat" }), []);
  const { messages, sendMessage, status, error, stop } = useChat({ transport });
  const [input, setInput] = useState("");
  const bottom = useRef<HTMLDivElement>(null);
  const busy = status === "submitted" || status === "streaming";

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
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
      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="mx-auto max-w-3xl space-y-5">
          {messages.length === 0 && (
            <div className="py-8 text-center">
              <div className="text-5xl">🪔</div>
              <h2 className="mt-3 font-serif text-3xl font-semibold">What shall we learn today, {profile.name}?</h2>
              <p className="mt-2 text-muted">
                I&apos;ll explain things the {profile.style.toLowerCase()} way, at a {profile.pace.toLowerCase()} pace.
                {notes.length > 0 && ` I can also see your ${notes.length} note${notes.length === 1 ? "" : "s"}.`}
              </p>
              <div className="mt-6 grid gap-2 sm:grid-cols-2">
                {starters.map((s) => (
                  <button key={s} onClick={() => send(s)} className="rounded-2xl border border-line bg-paper p-3 text-left text-sm transition hover:border-saffron">
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m) => (
            <div key={m.id} className={`flex gap-3 ${m.role === "user" ? "justify-end" : ""}`}>
              {m.role !== "user" && <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-saffron/15">🪔</div>}
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-2.5 ${
                  m.role === "user" ? "bg-terracotta text-white" : "prose-amma border border-line bg-paper"
                }`}
              >
                {m.parts.map((part, i) =>
                  part.type === "text" ? (
                    m.role === "user" ? (
                      <p key={i} className="whitespace-pre-wrap">{part.text}</p>
                    ) : (
                      <ReactMarkdown key={i} remarkPlugins={[remarkGfm]}>{part.text}</ReactMarkdown>
                    )
                  ) : null,
                )}
              </div>
            </div>
          ))}
          {status === "submitted" && <div className="pl-11 text-sm text-muted">Amma is thinking…</div>}
          {error && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">Something went wrong: {error.message}</div>}
          <div ref={bottom} />
        </div>
      </div>

      <form
        className="border-t border-line bg-cream/80 px-4 py-3 backdrop-blur"
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        <div className="mx-auto flex max-w-3xl gap-2">
          <textarea
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
            placeholder="Ask Amma anything…"
            className="flex-1 resize-none rounded-2xl border border-line bg-paper px-4 py-3 outline-none focus:border-saffron"
          />
          {busy ? (
            <button type="button" onClick={stop} className="rounded-2xl border border-line px-5 font-semibold">Stop</button>
          ) : (
            <button disabled={!input.trim()} className="rounded-2xl bg-terracotta px-5 font-semibold text-white disabled:opacity-40">Send</button>
          )}
        </div>
      </form>
    </div>
  );
}
