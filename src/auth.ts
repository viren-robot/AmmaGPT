import NextAuth from "next-auth";
import Google from "next-auth/providers/google";

// Google OAuth 2.0 sign-in. Sessions live in a signed, encrypted cookie (JWT), so no database is needed.
export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google], // reads AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET
  session: { strategy: "jwt" },
  pages: { signIn: "/sign-in", error: "/sign-in" },
  trustHost: true,
  callbacks: {
    /*
     * One AmmaGPT account per Google account. Auth.js gives each sign-in a fresh random user id, so we use
     * Google's permanent account id instead ("g-<google id>"). Sessions created before this used random ids;
     * those are signed out once, and on the next sign-in their data is merged into the real account.
     */
    jwt({ token, account }) {
      if (account) {
        if (account.provider === "google" && account.providerAccountId) token.sub = `g-${account.providerAccountId}`;
        return token;
      }
      if (!token.sub?.startsWith("g-")) return null;
      return token;
    },
    // Expose the stable account id so each learner keeps their own plan, profile and notes.
    session({ session, token }) {
      if (session.user && token.sub) session.user.id = token.sub;
      return session;
    },
  },
});
