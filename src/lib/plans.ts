/** What learners can buy (shared by server and browser). Amounts are in paise. */
export const PLANS = {
  monthly: { label: "1 month", price: "₹29", per: "", amount: 2900, months: 1, note: "One payment for 1 month. No auto-renewal." },
  /** No longer sold (kept so earlier 6-month passes still show correctly). */
  half: { label: "6 months", price: "₹499", per: "", amount: 49900, months: 6, note: "One payment for 6 months." },
  year: { label: "1 year", price: "₹299", per: "", amount: 29900, months: 12, note: "One payment. About ₹25/month, save ₹49." },
} as const;
export type PlanId = keyof typeof PLANS;
/** Every plan is now a one-time payment (no AutoPay mandate). */
export type PrepaidPlan = PlanId;
export const PLAN_ORDER: PlanId[] = ["monthly", "year"];

/**
 * Prices were lowered on 17 Dec 2026 (from ₹99 / ₹499 / ₹899). Passes bought at the old prices get extra days so
 * each payment is worth what it would buy now: ₹99 ≈ 3.4 months, ₹499 ≈ 19 months, ₹899 ≈ 3 years.
 */
export const REPRICE_BONUS_DAYS: Record<PlanId, number> = { monthly: 73, half: 392, year: 730 };

/** Free trial length in days: from an account's first sign-in, once per account. */
export const TRIAL_DAYS = 10;
/** The end-of-trial reminder appears when this many days (or fewer) are left. */
export const REMIND_DAYS = 3;
