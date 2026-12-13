import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { maskPhone, phoneConfigured, verifiedPhone } from "@/lib/phone";

/*
 * Sign in with Google, or with a mobile number (SMS code sent by Google Firebase).
 * Sessions live in a signed, encrypted cookie (JWT), so no database is needed.
 */
const phone = Credentials({
  id: "phone",
  name: "Mobile number",
  credentials: { idToken: {} },
  // The browser proves the number with Firebase; we check Firebase's token and use the number as the account.
  async authorize(c) {
    try {
      const number = await verifiedPhone(String(c?.idToken ?? ""));
      return { id: `p-${number}`, name: maskPhone(number) };
    } catch (e) {
      console.error("auth: phone token rejected", e);
      return null;
    }
  },
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: phoneConfigured ? [Google, phone] : [Google], // Google reads AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET
  session: { strategy: "jwt" },
  pages: { signIn: "/sign-in", error: "/sign-in" },
  trustHost: true,
  callbacks: {
    /*
     * One AmmaGPT account per Google account. Auth.js gives each sign-in a fresh random user id, so we use
     * Google's permanent account id instead ("g-<google id>"). Sessions created before this used random ids;
     * those are signed out once, and on the next sign-in their data is merged into the real account.
     * Phone sign-ins use the verified number ("p-+919876543210"), so one number is one account.
     */
    jwt({ token, account, user }) {
      if (account) {
        if (account.provider === "google" && account.providerAccountId) token.sub = `g-${account.providerAccountId}`;
        if (account.provider === "phone" && user?.id) token.sub = user.id;
        return token;
      }
      if (!token.sub?.startsWith("g-") && !token.sub?.startsWith("p-")) return null;
      return token;
    },
    // Expose the stable account id so each learner keeps their own plan, profile and notes.
    session({ session, token }) {
      if (session.user && token.sub) session.user.id = token.sub;
      return session;
    },
  },
});
