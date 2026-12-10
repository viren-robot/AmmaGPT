"use client";
/** Browser helpers for an account's saved chats and MUN drafts (see /api/saved/[kind]). */
export type SavedKind = "chats" | "mun";
export type SavedSummary = { id: string; title: string; updatedAt: number };
export type SavedItem<T> = SavedSummary & { data: T };

const url = (kind: SavedKind, id?: string) => `/api/saved/${kind}${id ? `?id=${encodeURIComponent(id)}` : ""}`;

/** The account's saved items, newest first, or null when account storage isn't available. */
export async function listSaved(kind: SavedKind): Promise<SavedSummary[] | null> {
  const r = await fetch(url(kind), { cache: "no-store" });
  if (!r.ok) throw new Error("Couldn't load your saved items.");
  const d = (await r.json()) as { enabled: boolean; items: SavedSummary[] };
  return d.enabled ? d.items : null;
}

export async function getSaved<T>(kind: SavedKind, id: string): Promise<SavedItem<T>> {
  const r = await fetch(url(kind, id), { cache: "no-store" });
  if (!r.ok) throw new Error("Couldn't open that. It may have been deleted.");
  return r.json();
}

export async function putSaved<T>(kind: SavedKind, item: SavedItem<T>) {
  const r = await fetch(url(kind), { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(item) });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "Couldn't save to your account.");
}

export async function deleteSaved(kind: SavedKind, ids: string[]) {
  await fetch(url(kind), { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ ids }) });
}

export const newSavedId = () => (crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`).slice(0, 36);

export const savedWhen = (t: number) =>
  new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
