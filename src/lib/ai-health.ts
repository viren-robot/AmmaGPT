import { friendlyError } from "./profile";
import { redisEnabled, store } from "./redis";

/*
 * Watches for the AI account running out of credits (Anthropic "billing_error" / "credit balance is too low",
 * or AI Gateway "insufficient funds"). Learners get a calm message; the admin dashboard shows a warning
 * until Amma answers successfully again. Stored in Redis hash `ai:health`.
 */
const KEY = "ai:health";

export function isOutOfCredits(error: unknown): boolean {
  const e = error as { message?: string; responseBody?: string; statusCode?: number } | undefined;
  const text = `${e?.message ?? ""} ${e?.responseBody ?? ""}`.toLowerCase();
  return (
    text.includes("billing_error") ||
    text.includes("credit balance") ||
    text.includes("insufficient funds") ||
    text.includes("insufficient_funds") ||
    e?.statusCode === 402
  );
}

const record = (fields: Record<string, string>) => {
  if (redisEnabled) void store.hset(KEY, fields).catch((err) => console.error("ai-health:", err));
};

/** Call after a successful AI answer: clears the out-of-credits warning. */
export function recordAiSuccess() {
  record({ lastOkAt: String(Date.now()) });
}

/** The message to show a learner for an AI error; records out-of-credits for the admin dashboard. */
export function aiErrorMessage(error: unknown): string {
  if (isOutOfCredits(error)) {
    console.error("ai-health: OUT OF CREDITS", error);
    if (redisEnabled)
      void (async () => {
        const h = (await store.hgetall(KEY)) ?? {};
        const ongoing = Number(h.lastFailAt || 0) > Number(h.lastOkAt || 0);
        await store.hset(KEY, {
          lastFailAt: String(Date.now()),
          firstFailAt: ongoing && h.firstFailAt ? String(h.firstFailAt) : String(Date.now()),
          failCount: String(ongoing ? Number(h.failCount || 0) + 1 : 1),
        });
      })().catch((err) => console.error("ai-health:", err));
    return "Amma is taking a short break right now. We've been told and are fixing it. Please try again a little later. 🙏";
  }
  return friendlyError(error);
}

export type AiHealth = { outOfCredits: boolean; firstFailAt: number | null; lastFailAt: number | null; failCount: number };

/** For the admin dashboard. */
export async function getAiHealth(): Promise<AiHealth> {
  if (!redisEnabled) return { outOfCredits: false, firstFailAt: null, lastFailAt: null, failCount: 0 };
  const h = (await store.hgetall(KEY)) ?? {};
  const lastFail = Number(h.lastFailAt || 0);
  const out = lastFail > Number(h.lastOkAt || 0);
  return { outOfCredits: out, firstFailAt: out ? Number(h.firstFailAt || lastFail) : null, lastFailAt: lastFail || null, failCount: out ? Number(h.failCount || 0) : 0 };
}
