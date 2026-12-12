import { convertToModelMessages, createUIMessageStreamResponse, streamText, toUIMessageStream, type UIMessage } from "ai";
import { z } from "zod";
import { paywall } from "@/lib/billing";
import { MODEL } from "@/lib/model";
import { requireUser } from "@/lib/session";
import { aiErrorMessage, recordAiSuccess } from "@/lib/ai-health";
import { checkLimit, recordUsage } from "@/lib/usage";
import { buildInstructions, emptyProgress, notesSchema, profileSchema, progressSchema } from "@/lib/profile";

export const maxDuration = 60;

/**
 * Drops the model's earlier hidden reasoning before sending the chat back. Anthropic binds each reasoning block
 * to the exact system prompt it was made with, and Amma's prompt changes between turns (new topics, quiz scores,
 * notes), so re-sending old reasoning makes the API reject the request. The visible conversation is all Amma needs.
 */
function withoutReasoning(messages: UIMessage[]): UIMessage[] {
  return messages
    .map((m) => ({ ...m, parts: m.parts.filter((p) => !p.type.startsWith("reasoning")) }))
    .filter((m) => m.parts.length > 0);
}

const bodySchema = z.object({
  messages: z.array(z.any()).max(100),
  profile: profileSchema,
  progress: progressSchema.default(emptyProgress),
  notes: notesSchema,
});

export async function POST(req: Request) {
  const u = await requireUser();
  if ("error" in u) return u.error;
  const blocked = await paywall(u.uid);
  if (blocked) return blocked;
  const limited = await checkLimit(u.uid, "chat");
  if (limited) return limited;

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
    messages: await convertToModelMessages(withoutReasoning(messages as UIMessage[])),
    onFinish: ({ totalUsage }) => {
      recordAiSuccess();
      recordUsage(u.uid, totalUsage);
    },
  });

  return createUIMessageStreamResponse({ stream: toUIMessageStream({ stream: result.stream, onError: aiErrorMessage }) });
}
