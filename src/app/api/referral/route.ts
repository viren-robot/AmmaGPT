import { billingEnabled, getReferral } from "@/lib/billing";
import { requireUser } from "@/lib/session";
import { SITE_URL } from "@/lib/site";

/** This account's referral link and how many friends joined and paid. */
export async function GET() {
  const u = await requireUser();
  if ("error" in u) return u.error;
  if (!billingEnabled) return Response.json({ enabled: false });
  try {
    const r = await getReferral(u.uid);
    return Response.json({ enabled: true, ...r, link: `${SITE_URL}/r/${r.code}` });
  } catch (e) {
    console.error("referral: GET failed", e);
    return Response.json({ error: "Couldn't load your invite link." }, { status: 502 });
  }
}
