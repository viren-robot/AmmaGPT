"use client";
import { useEffect, useState } from "react";
import { deleteSaved, listSaved, savedWhen, type SavedKind, type SavedSummary } from "@/lib/saved-client";

/** A list of an account's saved chats or MUN drafts, with open and delete. */
export default function History({
  kind,
  refresh,
  onOpen,
  onDeleted,
  empty,
  compact,
  activeId,
}: {
  kind: SavedKind;
  /** Change this number to reload the list. */
  refresh: number;
  onOpen: (id: string) => void;
  onDeleted?: (id: string) => void;
  empty: string;
  /** Sidebar style: one line per chat, delete on hover. */
  compact?: boolean;
  /** The open conversation, highlighted in the list. */
  activeId?: string;
}) {
  const [items, setItems] = useState<SavedSummary[] | null | undefined>(undefined);
  const [err, setErr] = useState("");

  useEffect(() => {
    let live = true;
    listSaved(kind)
      .then((x) => live && (setItems(x), setErr("")))
      .catch((e: Error) => live && setErr(e.message));
    return () => {
      live = false;
    };
  }, [kind, refresh]);

  if (err) return <p className="p-4 text-sm text-terracotta">{err}</p>;
  if (items === undefined) return <p className="p-4 text-sm text-muted">Loading…</p>;
  if (items === null) return <p className="p-4 text-sm text-muted">Saving to your account isn&apos;t available right now.</p>;
  if (!items.length) return <p className="p-4 text-sm text-muted">{empty}</p>;
  const remove = async (it: SavedSummary) => {
    if (!confirm(`Delete “${it.title}”?`)) return;
    await deleteSaved(kind, [it.id]);
    setItems((xs) => xs?.filter((x) => x.id !== it.id));
    onDeleted?.(it.id);
  };
  if (compact)
    return (
      <ul className="space-y-0.5">
        {items.map((it) => (
          <li key={it.id} className={`group flex items-center rounded-xl ${it.id === activeId ? "bg-line/70" : "hover:bg-line/50"}`}>
            <button onClick={() => onOpen(it.id)} title={it.title} className="min-w-0 flex-1 truncate px-3 py-3 text-left text-base md:py-2 md:text-sm">
              {it.title}
            </button>
            <button
              onClick={() => remove(it)}
              className="mr-1 rounded-lg px-2.5 py-2 text-sm text-muted md:px-1.5 md:py-1 md:text-xs opacity-100 hover:text-terracotta md:opacity-0 md:group-hover:opacity-100"
              aria-label={`Delete ${it.title}`}
            >
              🗑
            </button>
          </li>
        ))}
      </ul>
    );
  return (
    <ul className="divide-y divide-line">
      {items.map((it) => (
        <li key={it.id} className="flex items-center gap-2 px-2 py-1">
          <button onClick={() => onOpen(it.id)} className="min-w-0 flex-1 rounded-xl px-2 py-2 text-left hover:bg-cream">
            <span className="block truncate text-sm font-semibold">{it.title}</span>
            <span className="text-xs text-muted">{savedWhen(it.updatedAt)}</span>
          </button>
          <button
            onClick={async () => {
              if (!confirm(`Delete “${it.title}”?`)) return;
              await deleteSaved(kind, [it.id]);
              setItems((xs) => xs?.filter((x) => x.id !== it.id));
              onDeleted?.(it.id);
            }}
            className="rounded-lg px-2 py-1 text-sm text-muted hover:text-terracotta"
            aria-label="Delete"
          >
            🗑
          </button>
        </li>
      ))}
    </ul>
  );
}
