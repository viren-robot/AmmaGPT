import { z } from "zod";
import { noteSchema, type Note } from "@/lib/profile";
import { redisEnabled, store } from "@/lib/redis";
import { requireUser } from "@/lib/session";

/*
 * Each account's notebook, stored in Redis as a hash `notes:<userId>`: note id → note JSON.
 * Notes are not behind the paywall: learners can always read and write their own notes.
 */
const MAX_NOTES = 200;
const key = (uid: string) => `notes:${uid}`;

function parse(raw: unknown): Note | null {
  try {
    const r = noteSchema.safeParse(typeof raw === "string" ? JSON.parse(raw) : raw);
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}

const off = () => Response.json({ enabled: false, notes: [] });

/** All of this account's notes, newest first. */
export async function GET() {
  const u = await requireUser();
  if ("error" in u) return u.error;
  if (!redisEnabled) return off();
  try {
    const all = (await store.hgetall(key(u.uid))) ?? {};
    const notes = Object.values(all).map(parse).filter((n): n is Note => n !== null).sort((a, b) => b.updatedAt - a.updatedAt);
    return Response.json({ enabled: true, notes });
  } catch (e) {
    console.error("notes: GET failed", e);
    return Response.json({ error: "Couldn't load your notes from your account." }, { status: 502 });
  }
}

const putSchema = z.object({ notes: z.array(noteSchema).min(1).max(MAX_NOTES) });

/** Save notes (create or update). An older copy never overwrites a newer one. */
export async function PUT(req: Request) {
  const u = await requireUser();
  if ("error" in u) return u.error;
  if (!redisEnabled) return off();
  const parsed = putSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid notes" }, { status: 400 });
  try {
    const existing = (await store.hgetall(key(u.uid))) ?? {};
    const updates: Record<string, string> = {};
    for (const n of parsed.data.notes) {
      const old = parse(existing[n.id]);
      if (old && old.updatedAt > n.updatedAt) continue;
      updates[n.id] = JSON.stringify(n);
    }
    const total = new Set([...Object.keys(existing), ...Object.keys(updates)]).size;
    if (total > MAX_NOTES) return Response.json({ error: `You can keep up to ${MAX_NOTES} notes. Delete some old ones first.` }, { status: 409 });
    if (Object.keys(updates).length) await store.hset(key(u.uid), updates);
    return Response.json({ ok: true, saved: Object.keys(updates).length });
  } catch (e) {
    console.error("notes: PUT failed", e);
    return Response.json({ error: "Couldn't save your notes to your account." }, { status: 502 });
  }
}

const delSchema = z.union([z.object({ ids: z.array(z.string().min(1).max(64)).min(1).max(MAX_NOTES) }), z.object({ all: z.literal(true) })]);

/** Delete some notes, or the whole notebook ({ all: true }). */
export async function DELETE(req: Request) {
  const u = await requireUser();
  if ("error" in u) return u.error;
  if (!redisEnabled) return off();
  const parsed = delSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  try {
    if ("all" in parsed.data) await store.del(key(u.uid));
    else await store.hdel(key(u.uid), parsed.data.ids);
    return Response.json({ ok: true });
  } catch (e) {
    console.error("notes: DELETE failed", e);
    return Response.json({ error: "Couldn't delete from your account." }, { status: 502 });
  }
}
