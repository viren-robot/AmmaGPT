import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = { title: "Refunds & cancellation · AmmaGPT" };

export default function Refunds() {
  return (
    <LegalPage title="Refund and cancellation policy" updated="7 December 2026">
      <h2>Try before you pay</h2>
      <p>Every new account gets a free week, once. You are only charged if you choose to subscribe.</p>

      <h2>Cancelling</h2>
      <ul>
        <li>Cancel the monthly plan anytime from <b>Settings → Your plan → Cancel monthly plan</b>. No questions asked.</li>
        <li>It stops renewing, and you keep full access until the end of the month you&apos;ve already paid for.</li>
        <li>Your notes stay in your account, and your progress and settings stay on your device, after you cancel.</li>
      </ul>

      <h2>Refunds</h2>
      <ul>
        <li>Monthly payments are generally not refundable for the part of a month you have used.</li>
        <li>6-month and 1-year passes are paid once and never renew, so there is nothing to cancel. If you change your mind, email us within 7 days of buying and we will refund the pass in full. After 7 days, passes are not refundable.</li>
        <li>If you were charged by mistake (for example, charged twice, or charged after cancelling), email us within 7 days of the charge and we will refund it in full.</li>
        <li>If you subscribed and couldn&apos;t use AmmaGPT because of a problem on our side, email us within 7 days and we will refund that month.</li>
        <li>Approved refunds go back to your original payment method within 5–7 working days, depending on your bank.</li>
      </ul>

      <h2>How to ask</h2>
      <p>
        Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> with the email address you sign in with and the date of the charge. We reply
        within 2 working days.
      </p>
    </LegalPage>
  );
}
