import { generateText, Output } from "ai";
import { z } from "zod";
import { aiErrorMessage, recordAiSuccess } from "@/lib/ai-health";
import { paywall } from "@/lib/billing";
import { MODEL } from "@/lib/model";
import { profileSchema } from "@/lib/profile";
import { requireUser } from "@/lib/session";
import { checkLimit, recordUsage } from "@/lib/usage";

export const maxDuration = 60;

const bodySchema = z.object({ subject: z.string().trim().min(1).max(60), profile: profileSchema });
const chaptersSchema = z.object({ chapters: z.array(z.string()).max(25) });

/** Suggests the usual chapter list for a subject at the learner's grade and board (to pick from; may not match every edition). */
export async function POST(req: Request) {
  const u = await requireUser();
  if ("error" in u) return u.error;
  const blocked = await paywall(u.uid);
  if (blocked) return blocked;
  const limited = await checkLimit(u.uid, "practice");
  if (limited) return limited;
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Please choose a subject." }, { status: 400 });
  const { subject, profile } = parsed.data;
  try {
    const { output, usage } = await generateText({
      model: MODEL,
      output: Output.object({ schema: chaptersSchema }),
      prompt: `List the chapter names, in order, of the standard ${subject} textbook for ${profile.grade || "this grade"}, ${profile.board || "Indian school"} board${/cbse/i.test(profile.board) ? " (NCERT)" : ""}. Use the chapter titles only, no numbers. If you are not sure of the exact list, give the main topics taught in that subject at that grade instead. Return at most 20.`,
    });
    recordAiSuccess();
    recordUsage(u.uid, usage);
    return Response.json(output);
  } catch (e) {
    return Response.json({ error: aiErrorMessage(e) }, { status: 502 });
  }
}
