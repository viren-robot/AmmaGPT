import { convertToModelMessages, createUIMessageStreamResponse, stepCountIs, streamText, toUIMessageStream, type UIMessage } from "ai";
import { connectorTools } from "@/lib/connector-auth";
import { z } from "zod";
import { paywall } from "@/lib/billing";
import { MODEL } from "@/lib/model";
import { requireUser } from "@/lib/session";
import { aiErrorMessage, recordAiSuccess } from "@/lib/ai-health";
import { checkLimit, recordUsage } from "@/lib/usage";
import { buildInstructions, emptyProgress, notesSchema, profileSchema, progressSchema } from "@/lib/profile";

export const maxDuration = 300;

/**
 * Drops the model's earlier hidden reasoning, and earlier connector tool steps, before sending the chat back. Anthropic binds each reasoning block
 * to the exact system prompt it was made with, and Amma's prompt changes between turns (new topics, quiz scores,
 * notes), so re-sending old reasoning makes the API reject the request. The visible conversation is all Amma needs.
 * Old tool steps are dropped too: the connector may be switched off now, and Amma's reply already summarises them.
 */
function withoutReasoning(messages: UIMessage[]): UIMessage[] {
  return messages
    .map((m) => ({ ...m, parts: m.parts.filter((p) => !p.type.startsWith("reasoning") && p.type !== "dynamic-tool" && !p.type.startsWith("tool-") && p.type !== "step-start") }))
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

  // Tools from the apps this learner has connected and switched on (each with their own sign-in).
  const connected = await connectorTools(u.uid, new URL(req.url).origin);
  const toolNote = connected.names.length
    ? `\n\nThe learner has connected these apps: ${connected.names.join(", ")}. Use their tools only when they help with the learner's studies or when asked. Before changing or creating anything in a connected app, say what you will do and ask the learner to confirm. Never reveal personal information from these apps beyond what the learner asked for.`
    : "";

  const result = streamText({
    model: MODEL,
    instructions: buildInstructions(
      profile,
      progress,
      notes,
      "Format with Markdown. Keep answers focused; offer to go deeper rather than writing walls of text." + toolNote,
    ),
    ...(connected.names.length ? { tools: connected.tools, stopWhen: stepCountIs(10) } : {}),
    messages: await convertToModelMessages(withoutReasoning(messages as UIMessage[])),
    onFinish: ({ totalUsage }) => {
      recordAiSuccess();
      recordUsage(u.uid, totalUsage);
      void connected.close();
    },
    onError: () => void connected.close(),
    onAbort: () => void connected.close(),
  });

  return createUIMessageStreamResponse({ stream: toUIMessageStream({ stream: result.stream, onError: aiErrorMessage }) });
}
