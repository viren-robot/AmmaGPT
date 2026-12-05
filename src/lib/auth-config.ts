/** Sign-in is turned on once Clerk keys are configured (e.g. via the Vercel Marketplace). */
export const authEnabled = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && process.env.CLERK_SECRET_KEY);
