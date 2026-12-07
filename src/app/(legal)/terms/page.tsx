import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { OPERATOR_NAME } from "@/lib/site";

export const metadata: Metadata = { title: "Terms of service · AmmaGPT" };

export default function Terms() {
  return (
    <LegalPage title="Terms of service" updated="7 December 2026">
      <p>
        These terms are an agreement between you and {OPERATOR_NAME} (&ldquo;we&rdquo;), which runs AmmaGPT, an AI tutor. By signing in or
        using AmmaGPT you agree to them. If you don&apos;t agree, please don&apos;t use the service.
      </p>

      <h2>Who can use AmmaGPT</h2>
      <ul>
        <li>You sign in with a Google account, and you are responsible for activity on your account.</li>
        <li>If you are under 18, use AmmaGPT with the permission of a parent or guardian. Only an adult, or a learner with their parent or guardian&apos;s consent, may buy a subscription.</li>
      </ul>

      <h2>Free week and plans</h2>
      <ul>
        <li>Each account gets 7 days of free access, starting from its first sign-in. The free week is given once per account and is not reset by signing out or changing device.</li>
        <li>After that, continued access to Learn, Quiz, Flashcards and MUN mode (Amma Plus) needs one of these plans:
          <ul>
            <li><b>Monthly:</b> ₹99 per month, charged in advance and renewed automatically each month until you cancel.</li>
            <li><b>6 months:</b> ₹499, paid once. Gives 6 months of access. Does not renew automatically.</li>
            <li><b>1 year:</b> ₹899, paid once. Gives 12 months of access. Does not renew automatically.</li>
          </ul>
        </li>
        <li>A 6-month or 1-year pass bought during the free week starts when the free week ends. Buying another pass adds its time to the end of your current paid period.</li>
        <li>Payments are processed by Razorpay. We never see or store your card, UPI or bank details.</li>
        <li>You can cancel anytime from Settings. See our <Link href="/refunds">refund and cancellation policy</Link>.</li>
        <li>We may change the price with at least 30 days&apos; notice. A new price applies from your next renewal after the notice period, and you can cancel before then.</li>
      </ul>

      <h2>Using AmmaGPT well</h2>
      <ul>
        <li>AmmaGPT is a study aid. It can make mistakes: check important facts with a teacher, textbook or other reliable source.</li>
        <li>Follow your school&apos;s, exam board&apos;s and competition&apos;s rules (including Model UN conferences) on using AI. Drafts AmmaGPT writes are for learning; you are responsible for the work you submit.</li>
        <li>Don&apos;t use AmmaGPT to break the law, harass anyone, or try to disrupt, overload or get around the service&apos;s limits or payments.</li>
      </ul>

      <h2>Your content</h2>
      <p>
        Your profile, notes and progress belong to you. You let us process them only to run AmmaGPT for you, as described in our{" "}
        <Link href="/privacy">privacy policy</Link>.
      </p>

      <h2>Availability and liability</h2>
      <p>
        We work to keep AmmaGPT running but can&apos;t promise it will always be available or error-free. To the extent the law allows, AmmaGPT
        is provided &ldquo;as is&rdquo;, and our total liability to you is limited to the amount you paid us in the 3 months before the claim.
      </p>

      <h2>Ending your use</h2>
      <p>
        You can stop using AmmaGPT anytime. We may suspend accounts that break these terms. If we ever shut AmmaGPT down, we will refund the
        unused part of any paid month.
      </p>

      <h2>Changes and law</h2>
      <p>
        We may update these terms and will show the new date at the top; important changes will be announced in the app. These terms are
        governed by the laws of India.
      </p>
    </LegalPage>
  );
}
