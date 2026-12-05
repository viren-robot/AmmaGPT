import { getAccess } from "@/lib/billing";
import { requireUser } from "@/lib/session";

export async function GET() {
  const u = await requireUser();
  if ("error" in u) return u.error;
  return Response.json(await getAccess(u.uid));
}
