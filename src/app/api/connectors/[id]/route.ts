import { z } from "zod";
import { disconnect, listConnectors, setEnabled } from "@/lib/connector-auth";
import { connectorById } from "@/lib/connectors";
import { requireUser } from "@/lib/session";

/** Switch a connected connector on or off for Amma. */
export async function PATCH(req: Request, ctx: RouteContext<"/api/connectors/[id]">) {
  const u = await requireUser();
  if ("error" in u) return u.error;
  const { id } = await ctx.params;
  const body = z.object({ enabled: z.boolean() }).safeParse(await req.json().catch(() => ({})));
  if (!connectorById(id) || !body.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  await setEnabled(u.uid, id, body.data.enabled);
  return Response.json({ connectors: await listConnectors(u.uid) });
}

/** Disconnect: forget this learner's sign-in to the connector. */
export async function DELETE(_req: Request, ctx: RouteContext<"/api/connectors/[id]">) {
  const u = await requireUser();
  if ("error" in u) return u.error;
  const { id } = await ctx.params;
  if (!connectorById(id)) return Response.json({ error: "Unknown connector" }, { status: 404 });
  await disconnect(u.uid, id);
  return Response.json({ connectors: await listConnectors(u.uid) });
}
