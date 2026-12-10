import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = { title: "Refunds & cancellation · AmmaGPT" };

export default function Refunds() {
  return (
    <LegalPage title="Refund and cancellation policy" updated="10 December 2026">
      <h2>Try before you pay</h2>
      <p>Every new account gets a free week, once. You are only charged if you choose to subscribe.</p>

      <h2>No auto-renewal</h2>
      <ul>
        <li>Every plan (1 month, 6 months, 1 year) is a single payment. Nothing renews automatically and no AutoPay is set up, so there is nothing to cancel.</li>
        <li>If you subscribed earlier to the old auto-renewing monthly plan, you can still cancel it anytime from <b>Settings → Your plan</b> and keep access until the end of the paid month.</li>
        <li>Your notes stay in your account, and your progress and settings stay on your device, after a plan ends.</li>
      </ul>

      <h2>Refunds</h2>
      <ul>
                <li>If you change your mind, email us within 7 days of buying any plan and we will refund it in full. After 7 days, plans are not refundable.</li>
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
