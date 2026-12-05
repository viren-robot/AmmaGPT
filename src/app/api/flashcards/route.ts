import { auth } from "@clerk/nextjs/server";
import { authEnabled } from "@/lib/auth-config";
import { generateText, Output } from "ai";
import { z } from "zod";
import { AMMA_PERSONA, MODEL, learnerContext, profileSchema, progressSchema, emptyProgress, friendlyError } from "@/lib/profile";

export const maxDuration = 60;

const bodySchema = z.object({
  topic: z.string().trim().min(1).max(120),
  profile: profileSchema,
  progress: progressSchema.default(emptyProgress),
});

const cardsSchema = z.object({
  cards: z.array(
    z.object({
      front: z.string().describe("A term or short question"),
      back: z.string().describe("A concise answer, ideally with a memory hook tied to the learner's interests"),
    }),
  ),
});

export async function POST(req: Request) {
  if (!authEnabled) return Response.json({ error: "Sign-in is not set up yet" }, { status: 503 });
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Please sign in" }, { status: 401 });
  const parsed = bodySchema.safeParse(await req.json());
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  const { topic, profile, progress } = parsed.data;

  try {
    const { output } = await generateText({
      model: MODEL,
      instructions: `${AMMA_PERSONA}\n\n<learner_profile>\n${learnerContext(profile, progress)}\n</learner_profile>`,
      output: Output.object({ schema: cardsSchema }),
      prompt: `Make 8 flashcards on "${topic}" for this learner. Keep backs under 40 words.`,
    });
    return Response.json(output);
  } catch (e) {
    return Response.json({ error: friendlyError(e) }, { status: 502 });
  }
}
