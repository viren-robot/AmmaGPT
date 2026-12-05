import { billingEnabled, cancelSubscription } from "@/lib/billing";
import { requireUser } from "@/lib/session";

export async function POST() {
  const u = await requireUser();
  if ("error" in u) return u.error;
  if (!billingEnabled) return Response.json({ error: "Payments are not set up yet" }, { status: 503 });
  try {
    return Response.json(await cancelSubscription(u.uid));
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Couldn't cancel just now. Please try again." }, { status: 502 });
  }
}
