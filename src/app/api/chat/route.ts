import { convertToModelMessages, createUIMessageStreamResponse, streamText, toUIMessageStream, type UIMessage } from "ai";
import { z } from "zod";
import { auth } from "@/auth";
import { authEnabled } from "@/lib/auth-config";
import { MODEL, buildInstructions, emptyProgress, friendlyError, notesSchema, profileSchema, progressSchema } from "@/lib/profile";

export const maxDuration = 60;

const bodySchema = z.object({
  messages: z.array(z.any()).max(100),
  profile: profileSchema,
  progress: progressSchema.default(emptyProgress),
  notes: notesSchema,
});

export async function POST(req: Request) {
  if (!authEnabled) return Response.json({ error: "Sign-in is not set up yet" }, { status: 503 });
  const session = await auth();
  if (!session?.user?.id) return Response.json({ error: "Please sign in" }, { status: 401 });

  const parsed = bodySchema.safeParse(await req.json());
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  const { messages, profile, progress, notes } = parsed.data;

  const result = streamText({
    model: MODEL,
    instructions: buildInstructions(
      profile,
      progress,
      notes,
      "Format with Markdown. Keep answers focused; offer to go deeper rather than writing walls of text.",
    ),
    messages: await convertToModelMessages(messages as UIMessage[]),
  });

  return createUIMessageStreamResponse({ stream: toUIMessageStream({ stream: result.stream, onError: friendlyError }) });
}
