import { startConnect } from "@/lib/connector-auth";
import { connectorById } from "@/lib/connectors";
import { requireUser } from "@/lib/session";

/** Start signing in to a connector: returns the sign-in page to open, or { connected: true }. */
export async function POST(req: Request, ctx: RouteContext<"/api/connectors/[id]/connect">) {
  const u = await requireUser();
  if ("error" in u) return u.error;
  const { id } = await ctx.params;
  const c = connectorById(id);
  if (!c) return Response.json({ error: "Unknown connector" }, { status: 404 });
  try {
    const url = await startConnect(u.uid, id, new URL(req.url).origin);
    return Response.json(url ? { url } : { connected: true });
  } catch (e) {
    console.error(`connectors: connect ${id} failed`, e);
    return Response.json({ error: `Couldn't connect to ${c.name} right now. Please try again later.` }, { status: 502 });
  }
}
