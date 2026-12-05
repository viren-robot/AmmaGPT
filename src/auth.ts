import NextAuth from "next-auth";
import Google from "next-auth/providers/google";

// Google OAuth 2.0 sign-in. Sessions live in a signed, encrypted cookie (JWT), so no database is needed.
export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google], // reads AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET
  session: { strategy: "jwt" },
  pages: { signIn: "/sign-in", error: "/sign-in" },
  trustHost: true,
  callbacks: {
    // Expose Google's stable account id so each learner gets their own profile.
    session({ session, token }) {
      if (session.user && token.sub) session.user.id = token.sub;
      return session;
    },
  },
});
