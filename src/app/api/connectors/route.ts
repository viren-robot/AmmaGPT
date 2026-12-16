import { disconnect, listConnectors } from "@/lib/connector-auth";
import { redisEnabled } from "@/lib/redis";
import { requireUser } from "@/lib/session";

/** The approved connectors and this learner's status for each. */
export async function GET() {
  const u = await requireUser();
  if ("error" in u) return u.error;
  try {
    return Response.json({ connectors: await listConnectors(u.uid) });
  } catch (e) {
    console.error("connectors: list failed", e);
    return Response.json({ error: "Couldn't load connectors just now." }, { status: 502 });
  }
}

/** Erase everything: disconnect every connector for this learner. */
export async function DELETE() {
  const u = await requireUser();
  if ("error" in u) return u.error;
  if (redisEnabled) await disconnect(u.uid);
  return Response.json({ ok: true });
}
