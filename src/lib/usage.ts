import { redisEnabled, store } from "./redis";

/*
 * AI usage and cost tracking, plus fair-use daily limits per learner.
 *   usage:day:<YYYY-MM-DD>    hash  requests, input, output, micro (estimated cost in millionths of a US dollar)
 *   usage:users:<YYYY-MM-DD>  hash  userId -> micro
 *   usage:req:<userId>:<date>:<kind>  counter for daily limits
 * Days follow India time. Kept for 40 days.
 *
 * Prices default to Claude Sonnet 5.5 ($2 input / $10 output per million tokens) and can be changed with
 * AI_INPUT_USD_PER_MTOK and AI_OUTPUT_USD_PER_MTOK. USD_TO_INR sets the rupee estimate.
 */
const num = (v: string | undefined, d: number) => (v && Number.isFinite(Number(v)) ? Number(v) : d);
export const PRICE = {
  input: num(process.env.AI_INPUT_USD_PER_MTOK, 2),
  output: num(process.env.AI_OUTPUT_USD_PER_MTOK, 10),
  inr: num(process.env.USD_TO_INR, 85),
};

export type Kind = "chat" | "practice" | "mun";
/** Generous daily limits so normal study is never interrupted, but one account can't run up a huge bill. */
export const LIMITS: Record<Kind, number> = {
  chat: num(process.env.DAILY_LIMIT_CHAT, 150),
  practice: num(process.env.DAILY_LIMIT_PRACTICE, 40), // quizzes, flashcards and chapter practice
  mun: num(process.env.DAILY_LIMIT_MUN, 10),
};
const LABEL: Record<Kind, string> = { chat: "messages to Amma", practice: "quizzes, flashcards and practice sets", mun: "MUN drafts" };

const TTL = 40 * 24 * 60 * 60;
export const today = (offsetDays = 0) =>
  new Date(Date.now() - offsetDays * 86_400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

/** Counts a request; returns a 429 response once today's limit for this kind is used up. */
export async function checkLimit(uid: string, kind: Kind): Promise<Response | null> {
  if (!redisEnabled) return null;
  try {
    const key = `usage:req:${uid}:${today()}:${kind}`;
    const n = await store.incr(key);
    if (n === 1) await store.expire(key, 2 * 24 * 60 * 60);
    if (n > LIMITS[kind])
      return Response.json(
        {
          error: `You've reached today's limit of ${LIMITS[kind]} ${LABEL[kind]}. Amma needs a rest too! It resets at midnight. 🌙`,
          code: "daily_limit",
        },
        { status: 429 },
      );
  } catch (e) {
    console.error("usage: limit check failed", e); // never block learning because of a counting problem
  }
  return null;
}

type Usage = { inputTokens?: number; outputTokens?: number } | undefined;

/** Records tokens and estimated cost for one AI call. Fire-and-forget. */
export function recordUsage(uid: string, usage: Usage) {
  if (!redisEnabled || !usage) return;
  const input = usage.inputTokens ?? 0;
  const output = usage.outputTokens ?? 0;
  const micro = Math.round(input * PRICE.input + output * PRICE.output); // tokens × $/MTok = micro-dollars
  const d = today();
  void (async () => {
    const day = `usage:day:${d}`;
    const users = `usage:users:${d}`;
    await store.hincrby(day, "requests", 1);
    await store.hincrby(day, "input", input);
    await store.hincrby(day, "output", output);
    await store.hincrby(day, "micro", micro);
    await store.hincrby(users, uid, micro);
    await store.expire(day, TTL);
    await store.expire(users, TTL);
  })().catch((e) => console.error("usage: record failed", e));
}

export type Period = { requests: number; input: number; output: number; usd: number; inr: number };
export type UsageSummary = { today: Period; week: Period; month: Period; topUsers: { uid: string; inr: number }[]; days: { date: string; inr: number }[] };

const empty = (): Period => ({ requests: 0, input: 0, output: 0, usd: 0, inr: 0 });

/** Totals for the admin dashboard: today, last 7 days, last 30 days, and the heaviest users this month. */
export async function usageSummary(): Promise<UsageSummary> {
  const out: UsageSummary = { today: empty(), week: empty(), month: empty(), topUsers: [], days: [] };
  if (!redisEnabled) return out;
  const perUser = new Map<string, number>();
  for (let i = 0; i < 30; i++) {
    const date = today(i);
    const [day, users] = await Promise.all([store.hgetall(`usage:day:${date}`), store.hgetall(`usage:users:${date}`)]);
    const p: Period = {
      requests: Number(day?.requests ?? 0),
      input: Number(day?.input ?? 0),
      output: Number(day?.output ?? 0),
      usd: Number(day?.micro ?? 0) / 1e6,
      inr: 0,
    };
    p.inr = p.usd * PRICE.inr;
    const targets = i === 0 ? [out.today, out.week, out.month] : i < 7 ? [out.week, out.month] : [out.month];
    for (const t of targets) {
      t.requests += p.requests;
      t.input += p.input;
      t.output += p.output;
      t.usd += p.usd;
      t.inr += p.inr;
    }
    if (i < 14) out.days.unshift({ date, inr: p.inr });
    for (const [uid, micro] of Object.entries(users ?? {})) perUser.set(uid, (perUser.get(uid) ?? 0) + Number(micro));
  }
  out.topUsers = [...perUser.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([uid, micro]) => ({ uid, inr: (micro / 1e6) * PRICE.inr }));
  return out;
}
