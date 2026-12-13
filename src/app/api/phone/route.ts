import { getAccess, linkPhone } from "@/lib/billing";
import { phoneConfigured, verifiedPhone } from "@/lib/phone";
import { requireUser } from "@/lib/session";

/** The browser verified a phone number with Firebase; check its token and link the number to this account. */
export async function POST(req: Request) {
  const u = await requireUser();
  if ("error" in u) return u.error;
  if (!phoneConfigured) return Response.json({ error: "Phone verification isn't set up yet." }, { status: 503 });
  const body = (await req.json().catch(() => ({}))) as { idToken?: unknown };
  if (typeof body.idToken !== "string" || body.idToken.length > 4096) return Response.json({ error: "Missing verification." }, { status: 400 });
  let phone: string;
  try {
    phone = await verifiedPhone(body.idToken);
  } catch (e) {
    console.error("phone: token check failed", e);
    return Response.json({ error: "We couldn't confirm that code. Please send a new one and try again." }, { status: 400 });
  }
  try {
    const problem = await linkPhone(u.uid, u.email, phone);
    if (problem) return Response.json({ error: problem }, { status: 409 });
    return Response.json(await getAccess(u.uid, u.email));
  } catch (e) {
    console.error("phone: link failed", e);
    return Response.json({ error: "Couldn't save your number just now. Please try again." }, { status: 502 });
  }
}
