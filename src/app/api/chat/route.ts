import { auth } from "@clerk/nextjs/server";
import { authEnabled } from "@/lib/auth-config";
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from "ai";
import { z } from "zod";
import { AMMA_PERSONA, MODEL, learnerContext, profileSchema, progressSchema, emptyProgress, friendlyError } from "@/lib/profile";

export const maxDuration = 60;

const bodySchema = z.object({
  messages: z.array(z.any()).max(100),
  profile: profileSchema,
  progress: progressSchema.default(emptyProgress),
});

export async function POST(req: Request) {
  if (!authEnabled) return Response.json({ error: "Sign-in is not set up yet" }, { status: 503 });
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Please sign in" }, { status: 401 });
  const parsed = bodySchema.safeParse(await req.json());
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  const { messages, profile, progress } = parsed.data;

  const result = streamText({
    model: MODEL,
    instructions: `${AMMA_PERSONA}\n\n<learner_profile>\n${learnerContext(profile, progress)}\n</learner_profile>\n\nFormat with Markdown. Keep answers focused; offer to go deeper rather than writing walls of text.`,
    messages: await convertToModelMessages(messages as UIMessage[]),
  });

  return createUIMessageStreamResponse({ stream: toUIMessageStream({ stream: result.stream, onError: friendlyError }) });
}
