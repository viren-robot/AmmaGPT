import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { accountForEmail, checkLoginCode, emailLoginEnabled, normalizeEmail } from "@/lib/email-login";

// Google OAuth 2.0 sign-in. Sessions live in a signed, encrypted cookie (JWT), so no database is needed.
export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Google, // reads AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET
    // Email sign-in: a 6-digit code sent to the learner's inbox (see src/lib/email-login.ts).
    Credentials({
      id: "email-code",
      credentials: { email: {}, code: {} },
      async authorize(c) {
        if (!emailLoginEnabled) return null;
        const email = normalizeEmail(c.email);
        const code = typeof c.code === "string" ? c.code.trim() : "";
        if (!email || !(await checkLoginCode(email, code))) return null;
        return { id: await accountForEmail(email), email, name: null };
      },
    }),
  ],
  session: { strategy: "jwt" },
  pages: { signIn: "/sign-in", error: "/sign-in" },
  trustHost: true,
  callbacks: {
    /*
     * One AmmaGPT account per Google account. Auth.js gives each sign-in a fresh random user id, so we use
     * Google's permanent account id instead ("g-<google id>"). Sessions created before this used random ids;
     * those are signed out once, and on the next sign-in their data is merged into the real account.
     */
    jwt({ token, account, user }) {
      if (account) {
        if (account.provider === "google" && account.providerAccountId) token.sub = `g-${account.providerAccountId}`;
        else if (account.provider === "email-code" && user?.id) token.sub = user.id;
        return token;
      }
      if (!token.sub?.startsWith("g-") && !token.sub?.startsWith("e-")) return null;
      return token;
    },
    // Expose the stable account id so each learner keeps their own plan, profile and notes.
    session({ session, token }) {
      if (session.user && token.sub) session.user.id = token.sub;
      return session;
    },
  },
});
