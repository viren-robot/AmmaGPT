import { redisEnabled, store } from "./redis";

/*
 * Before accounts used Google's permanent id, every sign-in got a random id, so one person's plan, profile,
 * notes, chats and MUN drafts could be spread over several ids. The first time someone signs in with their
 * permanent id, this finds their older ids (matched by sign-in email) and merges everything into the real
 * account, then deletes the old copies. It runs once per account.
 */

const USERS = "billing:users";
const parse = <T>(v: unknown): T | null => {
  try {
    return typeof v === "string" ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
};
const num = (v: unknown) => (v == null || v === "" ? undefined : Number(v));

/** Copies hash fields from one key to another; for duplicates the copy with the newer `updatedAt` wins. */
async function mergeNewest(from: string, to: string) {
  const src = (await store.hgetall(from)) ?? {};
  if (!Object.keys(src).length) return;
  const dst = (await store.hgetall(to)) ?? {};
  const updates: Record<string, string> = {};
  for (const [field, value] of Object.entries(src)) {
    const a = parse<{ updatedAt?: number }>(value);
    const b = parse<{ updatedAt?: number }>(dst[field]);
    if (!b || (a?.updatedAt ?? 0) > (b.updatedAt ?? 0)) updates[field] = String(value);
  }
  if (Object.keys(updates).length) await store.hset(to, updates);
}

async function mergeBilling(oldId: string, uid: string) {
  const a = (await store.hgetall(`billing:${oldId}`)) ?? {};
  if (!Object.keys(a).length) return;
  const b = (await store.hgetall(`billing:${uid}`)) ?? {};
  const out: Record<string, string> = {};
  const starts = [num(a.trialStart), num(b.trialStart)].filter((x): x is number => !!x);
  if (starts.length) out.trialStart = String(Math.min(...starts)); // the free trial is never restarted
  // Keep whichever record has the most paid time, with its plan details.
  const best = (num(a.paidUntil) ?? 0) > (num(b.paidUntil) ?? 0) ? a : b;
  for (const f of ["paidUntil", "plan", "status", "subId", "checkedAt"]) if (best[f] != null && best[f] !== "") out[f] = String(best[f]);
  if (b.email || a.email) out.email = String(b.email || a.email);
  await store.hset(`billing:${uid}`, out);
}

async function mergeProfile(oldId: string, uid: string) {
  const a = (await store.hgetall(`profile:${oldId}`)) ?? {};
  if (!Object.keys(a).length) return;
  const b = (await store.hgetall(`profile:${uid}`)) ?? {};
  const out: Record<string, string> = {};
  for (const part of ["profile", "progress"]) {
    const at = `${part}At`;
    if (a[part] && (!b[part] || (num(a[at]) ?? 0) > (num(b[at]) ?? 0))) {
      out[part] = String(a[part]);
      out[at] = String(a[at] ?? Date.now());
    }
  }
  if (Object.keys(out).length) await store.hset(`profile:${uid}`, out);
}

/** Merges data from this person's older random ids into their permanent account. Safe to call on every visit. */
export async function mergeOldAccounts(uid: string, email?: string | null) {
  if (!redisEnabled || !email || !(uid.startsWith("g-") || uid.startsWith("e-"))) return;
  const flag = `merged:${uid}`;
  if (await store.get(flag)) return;
  const wanted = email.toLowerCase();
  const ids = await store.smembers(USERS);
  const old: string[] = [];
  for (const id of ids) {
    if (id === uid || id.startsWith("g-") || id.startsWith("e-")) continue;
    const e = (await store.hgetall(`billing:${id}`))?.email;
    if (e && String(e).toLowerCase() === wanted) old.push(id);
  }
  for (const id of old) {
    await mergeBilling(id, uid);
    await mergeProfile(id, uid);
    for (const k of ["notes", "chats", "chats-index", "mun", "mun-index"]) await mergeNewest(`${k}:${id}`, `${k}:${uid}`);
    for (const k of ["billing", "profile", "notes", "chats", "chats-index", "mun", "mun-index"]) await store.del(`${k}:${id}`);
    await store.srem(USERS, id);
  }
  await store.sadd(USERS, uid);
  await store.set(flag, String(Date.now()));
  if (old.length) console.log(`accounts: merged ${old.length} older id(s) into ${uid}`);
}
