import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { OPERATOR_NAME } from "@/lib/site";

export const metadata: Metadata = { title: "Terms of service · AmmaGPT" };

export default function Terms() {
  return (
    <LegalPage title="Terms of service" updated="12 December 2026">
      <p>
        These terms are an agreement between you and {OPERATOR_NAME} (&ldquo;we&rdquo;), which runs AmmaGPT, an AI tutor. By signing in or
        using AmmaGPT you agree to them. If you don&apos;t agree, please don&apos;t use the service.
      </p>

      <h2>Who can use AmmaGPT</h2>
      <ul>
        <li>You sign in with a Google account, and you are responsible for activity on your account.</li>
        <li>If you are under 18, use AmmaGPT with the permission of a parent or guardian. Only an adult, or a learner with their parent or guardian&apos;s consent, may buy a subscription.</li>
      </ul>

      <h2>Free trial and plans</h2>
      <ul>
        <li>Each account gets 10 days of free access, starting from its first sign-in. The free trial is given once per account and is not reset by signing out or changing device.</li>
        <li>After that, continued access to Learn, Quiz, Flashcards and MUN mode (Amma Plus) needs one of these plans:
          <ul>
            <li><b>1 month:</b> ₹29, paid once. Gives 1 month of access. Does not renew automatically.</li>
            <li><b>1 year:</b> ₹299, paid once. Gives 12 months of access. Does not renew automatically.</li>
          </ul>
        </li>
        <li>On 17 December 2026 we lowered our prices (from ₹99 for 1 month, ₹499 for 6 months and ₹899 for 1 year). Anyone who bought a plan at the old prices automatically gets extra access so their payment is worth what it buys at the new prices: 73 extra days for a ₹99 month, 392 extra days for a ₹499 6-month pass and 730 extra days for a ₹899 year.</li>
        <li>A plan bought during the free trial starts when the free trial ends. Buying another pass adds its time to the end of your current paid period.</li>
        <li>Payments are processed by Razorpay. We never see or store your card, UPI or bank details.</li>
        <li>No plan renews automatically or sets up AutoPay. To keep learning after a plan ends, buy another. See our <Link href="/refunds">refund policy</Link>.</li>
        <li>We may change the price with at least 30 days&apos; notice. A new price applies only to plans bought after the notice period.</li>
      </ul>

      <h2>Invite friends (referrals)</h2>
      <ul>
        <li>Each account has a personal referral code. A friend who enters it when signing up (or any time before buying their first plan) gets 20% off that plan. Each account can use one friend&apos;s code, once.</li>
        <li>When that friend buys their first plan, the person who invited them gets 1 month of free access, added on top of any time they already have. Up to 12 free months per account per year.</li>
        <li>The discount is for an account&apos;s first plan only and can&apos;t be used with your own code. Free months have no cash value. We may withdraw rewards gained through fake or duplicate accounts, and may change or end the programme with notice; rewards already earned are kept.</li>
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
