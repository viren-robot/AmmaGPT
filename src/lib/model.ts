import { anthropic } from "@ai-sdk/anthropic";
import type { LanguageModel } from "ai";

/**
 * The model Amma runs on (server only).
 * - With ANTHROPIC_API_KEY set, calls Anthropic directly (billed to your Anthropic account).
 * - Otherwise goes through Vercel AI Gateway (billed to your Vercel team).
 * AMMAGPT_MODEL overrides the model id for whichever route is used.
 */
export const MODEL: LanguageModel = process.env.ANTHROPIC_API_KEY
  ? anthropic(process.env.AMMAGPT_MODEL || "claude-sonnet-5-5")
  : process.env.AMMAGPT_MODEL || "anthropic/claude-sonnet-5.5";
