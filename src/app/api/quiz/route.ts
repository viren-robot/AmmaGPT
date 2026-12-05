import { auth } from "@clerk/nextjs/server";
import { authEnabled } from "@/lib/auth-config";
import { generateText, Output } from "ai";
import { z } from "zod";
import { AMMA_PERSONA, MODEL, learnerContext, profileSchema, progressSchema, emptyProgress, friendlyError } from "@/lib/profile";

export const maxDuration = 60;

const bodySchema = z.object({
  topic: z.string().trim().min(1).max(120),
  count: z.number().int().min(3).max(10).default(5),
  profile: profileSchema,
  progress: progressSchema.default(emptyProgress),
});

const quizSchema = z.object({
  questions: z.array(
    z.object({
      question: z.string(),
      options: z.array(z.string()).length(4),
      answerIndex: z.number().int().min(0).max(3),
      explanation: z.string().describe("Warm, encouraging explanation of why the answer is right"),
    }),
  ),
});

export async function POST(req: Request) {
  if (!authEnabled) return Response.json({ error: "Sign-in is not set up yet" }, { status: 503 });
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Please sign in" }, { status: 401 });
  const parsed = bodySchema.safeParse(await req.json());
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  const { topic, count, profile, progress } = parsed.data;

  try {
    const { output } = await generateText({
      model: MODEL,
      instructions: `${AMMA_PERSONA}\n\n<learner_profile>\n${learnerContext(profile, progress)}\n</learner_profile>`,
      output: Output.object({ schema: quizSchema }),
      prompt: `Create a ${count}-question multiple-choice quiz on "${topic}" pitched exactly at this learner's level. Use their interests in the scenarios where natural. Exactly 4 options each, one correct.`,
    });
    return Response.json(output);
  } catch (e) {
    return Response.json({ error: friendlyError(e) }, { status: 502 });
  }
}
