import { z } from "zod";
import { redisEnabled } from "@/lib/redis";
import { get, isKind, list, put, remove, removeAll } from "@/lib/saved";
import { requireUser } from "@/lib/session";

/*
 * An account's saved chats (/api/saved/chats) and MUN drafts (/api/saved/mun).
 * Not behind the paywall: learners can always see what they saved.
 */
type Ctx = { params: Promise<{ kind: string }> };

async function setup(ctx: Ctx) {
  const u = await requireUser();
  if ("error" in u) return { error: u.error };
  const { kind } = await ctx.params;
  if (!isKind(kind)) return { error: Response.json({ error: "Not found" }, { status: 404 }) };
  if (!redisEnabled) return { error: Response.json({ enabled: false, items: [] }) };
  return { uid: u.uid, kind };
}

const fail = (e: unknown, what: string) => {
  console.error(`saved: ${what} failed`, e);
  return Response.json({ error: "Couldn't reach your account just now." }, { status: 502 });
};

/** List (?id absent) or one item (?id=…). */
export async function GET(req: Request, ctx: Ctx) {
  const s = await setup(ctx);
  if ("error" in s) return s.error;
  const id = new URL(req.url).searchParams.get("id");
  try {
    if (id) {
      const item = await get(s.kind, s.uid, id);
      return item ? Response.json(item) : Response.json({ error: "Not found" }, { status: 404 });
    }
    return Response.json({ enabled: true, items: await list(s.kind, s.uid) });
  } catch (e) {
    return fail(e, "GET");
  }
}

const itemSchema = z.object({
  id: z.string().min(1).max(64),
  title: z.string().max(200),
  updatedAt: z.number(),
  data: z.unknown(),
});

export async function PUT(req: Request, ctx: Ctx) {
  const s = await setup(ctx);
  if ("error" in s) return s.error;
  const parsed = itemSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid item" }, { status: 400 });
  try {
    const ok = await put(s.kind, s.uid, { ...parsed.data, title: parsed.data.title.trim() || "Untitled" });
    return ok ? Response.json({ ok: true }) : Response.json({ error: "This is too large to save." }, { status: 413 });
  } catch (e) {
    return fail(e, "PUT");
  }
}

const delSchema = z.union([z.object({ ids: z.array(z.string().min(1).max(64)).min(1).max(100) }), z.object({ all: z.literal(true) })]);

export async function DELETE(req: Request, ctx: Ctx) {
  const s = await setup(ctx);
  if ("error" in s) return s.error;
  const parsed = delSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  try {
    if ("all" in parsed.data) await removeAll(s.kind, s.uid);
    else await remove(s.kind, s.uid, parsed.data.ids);
    return Response.json({ ok: true });
  } catch (e) {
    return fail(e, "DELETE");
  }
}
