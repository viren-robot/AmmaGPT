import { billingEnabled, getAccess, getReferral, redeemReferral } from "@/lib/billing";
import { requireUser } from "@/lib/session";

/** This account's referral code and how many friends joined and paid. */
export async function GET() {
  const u = await requireUser();
  if ("error" in u) return u.error;
  if (!billingEnabled) return Response.json({ enabled: false });
  try {
    const r = await getReferral(u.uid);
    return Response.json({ enabled: true, ...r });
  } catch (e) {
    console.error("referral: GET failed", e);
    return Response.json({ error: "Couldn't load your referral code." }, { status: 502 });
  }
}

/** Enter a friend's code: returns the updated access (with the discount), or a friendly error. */
export async function POST(req: Request) {
  const u = await requireUser();
  if ("error" in u) return u.error;
  const body = (await req.json().catch(() => ({}))) as { code?: unknown };
  if (typeof body.code !== "string") return Response.json({ error: "Please type the code." }, { status: 400 });
  try {
    const problem = await redeemReferral(u.uid, u.email, body.code.slice(0, 20));
    if (problem) return Response.json({ error: problem }, { status: 400 });
    return Response.json(await getAccess(u.uid, u.email));
  } catch (e) {
    console.error("referral: redeem failed", e);
    return Response.json({ error: "Couldn't check that code just now. Please try again." }, { status: 502 });
  }
}
