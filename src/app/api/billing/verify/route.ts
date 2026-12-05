import { z } from "zod";
import { billingEnabled, verifyPayment } from "@/lib/billing";
import { requireUser } from "@/lib/session";

const bodySchema = z.object({
  razorpay_payment_id: z.string().min(1).max(100),
  razorpay_subscription_id: z.string().min(1).max(100),
  razorpay_signature: z.string().regex(/^[a-f0-9]{64}$/),
});

export async function POST(req: Request) {
  const u = await requireUser();
  if ("error" in u) return u.error;
  if (!billingEnabled) return Response.json({ error: "Payments are not set up yet" }, { status: 503 });
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  try {
    return Response.json(await verifyPayment(u.uid, parsed.data));
  } catch (e) {
    console.error(e);
    return Response.json({ error: "We couldn't confirm that payment yet. Refresh in a minute; if it still shows unpaid, contact us and we'll sort it out." }, { status: 400 });
  }
}
