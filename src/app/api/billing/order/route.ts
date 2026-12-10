import { z } from "zod";
import { billingEnabled, createOrder, PlanConflict } from "@/lib/billing";
import { requireUser } from "@/lib/session";

const bodySchema = z.object({ plan: z.enum(["monthly", "half", "year"]) });

/** Create a one-time Razorpay order: 1 month (₹99), 6 months (₹499) or 1 year (₹899). No AutoPay mandate. */
export async function POST(req: Request) {
  const u = await requireUser();
  if ("error" in u) return u.error;
  if (!billingEnabled) return Response.json({ error: "Payments are not set up yet" }, { status: 503 });
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Please choose a plan" }, { status: 400 });
  try {
    return Response.json(await createOrder(u.uid, parsed.data.plan));
  } catch (e) {
    if (e instanceof PlanConflict) return Response.json({ error: e.message }, { status: 409 });
    console.error(e);
    return Response.json({ error: "Couldn't start the payment. Please try again." }, { status: 502 });
  }
}
