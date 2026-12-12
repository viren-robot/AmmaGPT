import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { CONTACT_ADDRESS, CONTACT_EMAIL, FEEDBACK_EMAIL, OPERATOR_NAME } from "@/lib/site";

export const metadata: Metadata = { title: "Contact · AmmaGPT" };

export default function Contact() {
  return (
    <LegalPage title="Contact us" updated="12 December 2026">
      <p>We&apos;d love to hear from you, whether it&apos;s a question, a problem with a payment, or an idea to make Amma better.</p>
      <ul>
        <li><b>Help, accounts and payments:</b> <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></li>
        <li><b>Ideas, tips and feedback:</b> <a href={`mailto:${FEEDBACK_EMAIL}?subject=AmmaGPT%20feedback`}>{FEEDBACK_EMAIL}</a></li>
        <li><b>Run by:</b> {OPERATOR_NAME}</li>
        {CONTACT_ADDRESS && <li><b>Address:</b> {CONTACT_ADDRESS}</li>}
      </ul>
      <p>We reply within 2 working days. For payment questions, please include the email address you sign in with.</p>
    </LegalPage>
  );
}
