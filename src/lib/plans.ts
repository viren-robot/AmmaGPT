/** What learners can buy (shared by server and browser). Amounts are in paise. */
export const PLANS = {
  monthly: { label: "1 month", price: "₹99", per: "", amount: 9900, months: 1, note: "One payment for 1 month. No auto-renewal." },
  half: { label: "6 months", price: "₹499", per: "", amount: 49900, months: 6, note: "One payment. About ₹83/month, save ₹95." },
  year: { label: "1 year", price: "₹899", per: "", amount: 89900, months: 12, note: "One payment. About ₹75/month, save ₹289." },
} as const;
export type PlanId = keyof typeof PLANS;
/** Every plan is now a one-time payment (no AutoPay mandate). */
export type PrepaidPlan = PlanId;
export const PLAN_ORDER: PlanId[] = ["monthly", "half", "year"];

/** Free trial length in days: from an account's first sign-in, once per account. */
export const TRIAL_DAYS = 10;
/** The end-of-trial reminder appears when this many days (or fewer) are left. */
export const REMIND_DAYS = 3;
