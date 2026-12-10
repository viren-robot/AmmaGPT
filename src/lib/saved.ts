import { store } from "./redis";

/*
 * Per-account saved items in Redis: chats and MUN drafts.
 *   `<kind>:<userId>`        hash  id → full item JSON
 *   `<kind>-index:<userId>`  hash  id → { id, title, updatedAt } (so lists stay small)
 * When an account reaches its limit, the oldest item is removed to make room.
 */
export const KINDS = {
  chats: { max: 50, maxBytes: 300_000 },
  mun: { max: 20, maxBytes: 200_000 },
} as const;
export type Kind = keyof typeof KINDS;
export const isKind = (k: string): k is Kind => k in KINDS;

export type Summary = { id: string; title: string; updatedAt: number };
export type Item = Summary & { data: unknown };

const full = (kind: Kind, uid: string) => `${kind}:${uid}`;
const index = (kind: Kind, uid: string) => `${kind}-index:${uid}`;

function parse<T>(raw: unknown): T | null {
  try {
    return typeof raw === "string" ? (JSON.parse(raw) as T) : (raw as T) ?? null;
  } catch {
    return null;
  }
}

export async function list(kind: Kind, uid: string): Promise<Summary[]> {
  const all = (await store.hgetall(index(kind, uid))) ?? {};
  return Object.values(all)
    .map((v) => parse<Summary>(v))
    .filter((s): s is Summary => !!s && typeof s.id === "string")
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function get(kind: Kind, uid: string, id: string): Promise<Item | null> {
  return parse<Item>(await store.hget(full(kind, uid), id));
}

/** Saves an item; an older copy never overwrites a newer one. Returns false if the item is too large. */
export async function put(kind: Kind, uid: string, item: Item): Promise<boolean> {
  const json = JSON.stringify(item);
  if (json.length > KINDS[kind].maxBytes) return false;
  const existing = parse<Summary>(await store.hget(index(kind, uid), item.id));
  if (existing && existing.updatedAt > item.updatedAt) return true;
  if (!existing) {
    const items = await list(kind, uid);
    const extra = items.length + 1 - KINDS[kind].max;
    if (extra > 0) await remove(kind, uid, items.slice(-extra).map((s) => s.id));
  }
  const summary: Summary = { id: item.id, title: item.title, updatedAt: item.updatedAt };
  await store.hset(full(kind, uid), { [item.id]: json });
  await store.hset(index(kind, uid), { [item.id]: JSON.stringify(summary) });
  return true;
}

export async function remove(kind: Kind, uid: string, ids: string[]) {
  if (!ids.length) return;
  await store.hdel(full(kind, uid), ids);
  await store.hdel(index(kind, uid), ids);
}

export async function removeAll(kind: Kind, uid: string) {
  await store.del(full(kind, uid));
  await store.del(index(kind, uid));
}
