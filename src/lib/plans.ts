/** What learners can buy (shared by server and browser). Amounts are in paise. */
export const PLANS = {
  monthly: { label: "Monthly", price: "₹99", per: "/month", amount: 9900, months: 1, note: "Renews every month. Cancel anytime." },
  half: { label: "6 months", price: "₹499", per: "", amount: 49900, months: 6, note: "One payment. About ₹83/month, save ₹95." },
  year: { label: "1 year", price: "₹999", per: "", amount: 99900, months: 12, note: "One payment. About ₹83/month, save ₹189." },
} as const;
export type PlanId = keyof typeof PLANS;
export type PrepaidPlan = Exclude<PlanId, "monthly">;
export const PLAN_ORDER: PlanId[] = ["monthly", "half", "year"];
