import { z } from "zod";
import { profileSchema, progressSchema } from "@/lib/profile";
import { redisEnabled, store } from "@/lib/redis";
import { requireUser } from "@/lib/session";

/*
 * An account's profile ("About you" settings) and learning progress, so they follow the learner across devices.
 * Stored in Redis hash `profile:<userId>`: profile, profileAt, progress, progressAt. Newer copies win.
 */
const key = (uid: string) => `profile:${uid}`;
const off = () => Response.json({ enabled: false });

export async function GET() {
  const u = await requireUser();
  if ("error" in u) return u.error;
  if (!redisEnabled) return off();
  try {
    const raw = (await store.hgetall(key(u.uid))) ?? {};
    const json = (v: unknown) => {
      try {
        return typeof v === "string" ? JSON.parse(v) : null;
      } catch {
        return null;
      }
    };
    const profile = profileSchema.safeParse(json(raw.profile));
    const progress = progressSchema.safeParse(json(raw.progress));
    return Response.json({
      enabled: true,
      profile: profile.success ? profile.data : null,
      profileAt: Number(raw.profileAt) || 0,
      progress: progress.success ? progress.data : null,
      progressAt: Number(raw.progressAt) || 0,
    });
  } catch (e) {
    console.error("profile: GET failed", e);
    return Response.json({ error: "Couldn't load your profile." }, { status: 502 });
  }
}

const putSchema = z.object({
  profile: profileSchema.nullable().optional(),
  profileAt: z.number().optional(),
  progress: progressSchema.optional(),
  progressAt: z.number().optional(),
});

export async function PUT(req: Request) {
  const u = await requireUser();
  if ("error" in u) return u.error;
  if (!redisEnabled) return off();
  const parsed = putSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  const b = parsed.data;
  try {
    const raw = (await store.hgetall(key(u.uid))) ?? {};
    const updates: Record<string, string> = {};
    if (b.profile !== undefined && b.profileAt && b.profileAt >= (Number(raw.profileAt) || 0)) {
      updates.profile = JSON.stringify(b.profile);
      updates.profileAt = String(b.profileAt);
    }
    if (b.progress && b.progressAt && b.progressAt >= (Number(raw.progressAt) || 0)) {
      updates.progress = JSON.stringify(b.progress);
      updates.progressAt = String(b.progressAt);
    }
    if (Object.keys(updates).length) await store.hset(key(u.uid), updates);
    return Response.json({ ok: true });
  } catch (e) {
    console.error("profile: PUT failed", e);
    return Response.json({ error: "Couldn't save your profile." }, { status: 502 });
  }
}

export async function DELETE() {
  const u = await requireUser();
  if ("error" in u) return u.error;
  if (!redisEnabled) return off();
  try {
    await store.del(key(u.uid));
    return Response.json({ ok: true });
  } catch (e) {
    console.error("profile: DELETE failed", e);
    return Response.json({ error: "Couldn't delete your profile." }, { status: 502 });
  }
}
