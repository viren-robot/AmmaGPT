import { generateText, Output } from "ai";
import { z } from "zod";
import { aiErrorMessage, recordAiSuccess } from "@/lib/ai-health";
import { paywall } from "@/lib/billing";
import { MODEL } from "@/lib/model";
import { buildInstructions, emptyProgress, profileSchema, progressSchema } from "@/lib/profile";
import { requireUser } from "@/lib/session";
import { checkLimit, recordUsage } from "@/lib/usage";

export const maxDuration = 120;

const bodySchema = z.object({
  subject: z.string().trim().min(1).max(60),
  chapter: z.string().trim().min(1).max(160),
  level: z.enum(["practice", "exam"]).default("practice"),
  profile: profileSchema,
  progress: progressSchema.default(emptyProgress),
});

const questionSchema = z.object({
  type: z.enum(["mcq", "fill", "short", "long", "numerical"]),
  marks: z.number().int().min(1).max(6),
  question: z.string(),
  options: z.array(z.string()).describe("Exactly 4 options for mcq; an empty list for every other type"),
  answerIndex: z.number().int().min(-1).max(3).describe("Index of the correct option for mcq; -1 for other types"),
  answer: z.string().describe("The model answer a teacher would accept, written at the learner's level; for numericals show the working"),
  explanation: z.string().describe("A short, kind explanation of the key idea"),
});

const practiceSchema = z.object({
  title: z.string(),
  questions: z.array(questionSchema).min(6).max(12),
});

export type PracticeSet = z.infer<typeof practiceSchema>;

/** A textbook-style exercise for one chapter, in the style of the learner's board. */
export async function POST(req: Request) {
  const u = await requireUser();
  if ("error" in u) return u.error;
  const blocked = await paywall(u.uid);
  if (blocked) return blocked;
  const limited = await checkLimit(u.uid, "practice");
  if (limited) return limited;

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Please choose a subject and chapter." }, { status: 400 });
  const { subject, chapter, level, profile, progress } = parsed.data;
  const board = profile.board || "the learner's school board";
  const grade = profile.grade || "the learner's class";
  const numerical = /math|physics|chemistry|science|account|econom|statistic/i.test(subject);

  try {
    const { output, usage } = await generateText({
      model: MODEL,
      instructions: buildInstructions(profile, progress),
      output: Output.object({ schema: practiceSchema }),
      prompt: `Write a textbook-style exercise for ${grade}, ${board}, subject "${subject}", chapter "${chapter}".
Make it look and feel like the end-of-chapter exercises in that board's textbooks${/cbse/i.test(board) ? " (NCERT style)" : ""}, at ${level === "exam" ? "board/school exam level, including a couple of higher-order thinking questions" : "practice level, building from easy to moderate"}.
Write 10 original questions in this mix:
- 4 multiple-choice (type "mcq", 1 mark each, exactly 4 options)
- 2 fill in the blanks (type "fill", 1 mark, use "_____" for the blank)
- 2 short-answer (type "short", 2–3 marks)
- 1 long-answer (type "long", 5 marks)
- ${numerical ? '1 numerical or problem to solve (type "numerical", 3 marks, show full working in the answer)' : '1 more short-answer (type "short", 3 marks)'}
Stay strictly within what this chapter teaches at this grade. Do not copy questions word for word from any textbook, and never invent facts. If the chapter name doesn't match this subject and grade, write questions on the closest matching topic and say so in the title.
Give a title like "${subject} · ${chapter} · Practice set".`,
    });
    recordAiSuccess();
    recordUsage(u.uid, usage);
    return Response.json(output);
  } catch (e) {
    return Response.json({ error: aiErrorMessage(e) }, { status: 502 });
  }
}
