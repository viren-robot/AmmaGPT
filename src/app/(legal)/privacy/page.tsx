import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { OPERATOR_NAME } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy policy · AmmaGPT" };

export default function Privacy() {
  return (
    <LegalPage title="Privacy policy" updated="19 December 2026">
      <p>
        {OPERATOR_NAME} runs AmmaGPT. We collect as little as we can, and we never sell your data or use it for advertising. This page explains
        exactly what happens to your information.
      </p>

      <h2>What we collect, and where it lives</h2>
      <ul>
        <li><b>Your Google account:</b> when you sign in, Google tells us your name, email address and profile photo. These are kept in a secure sign-in cookie in your browser. We use them to show your account and keep your work separate from others on the same device.</li>
        <li><b>Email sign-in:</b> if you sign in with email instead, we use your email address to send you a one-time 6-digit code and to identify your account. The code works for 10 minutes and can only be used once.</li>
        <li><b>Your profile and progress:</b> the details you fill in (name, grade, school, board, city, subjects, interests, goals) and your topics and quiz history are saved to your account in our database, so they follow you to any device you sign in on. A copy is kept in your browser.</li>
        <li><b>Your chats and MUN drafts:</b> your conversations with Amma (your latest 50) and your MUN speeches and resolutions (your latest 20) are saved to your account in our database so you can reopen them on any device. Only you can see them. You can delete any of them, or erase everything in Settings.</li>
        <li><b>Your notes:</b> notes you write are saved to your account in our database, so you can open them on any device you sign in on. A copy is also kept in your browser so they work offline. Only you can see them. Deleting a note, or erasing everything in Settings, deletes it from our database too.</li>
        <li><b>Questions you ask:</b> when you chat, make a quiz or flashcards, or use MUN mode, your question is sent to our server together with your profile, notes and progress (and any research guide you upload), so the AI can tailor the answer. We pass it to the AI provider to write the answer. The conversation itself is saved to your account as described above; we don&apos;t use it for anything else.</li>
        <li><b>Subscription records:</b> to run the free trial and subscription, we store your account ID, your sign-in email (so we can help you with payments), when your free trial started, and your Razorpay subscription ID and status. Nothing from your profile or notes is stored there.</li>
        <li><b>Apps you connect (Connectors):</b> if you connect an app in the Connectors screen, you sign in to that app on its own page and it gives AmmaGPT a sign-in key (token) for your account there. We store that key with your account and use it only when Amma uses that app for you during a chat. You can switch a connector off or disconnect it anytime; disconnecting, or erasing everything in Settings, deletes the key.</li>
        <li><b>Usage counts:</b> how many AI requests your account makes each day and their estimated cost, kept for 40 days, so we can apply fair-use daily limits and keep AmmaGPT affordable.</li>
        <li><b>Technical logs:</b> our hosting provider keeps short-lived server logs (for example, which pages were requested and errors) to keep the service working and secure.</li>
      </ul>

      <h2>Who we share it with</h2>
      <p>Only the services needed to run AmmaGPT, each for one purpose:</p>
      <ul>
        <li><b>Google</b>: sign-in.</li>
        <li><b>Resend</b>: sends the sign-in code emails.</li>
        <li><b>Anthropic</b>: the AI that writes Amma&apos;s answers. It receives your question with your profile and notes to tailor the answer. Under Anthropic&apos;s commercial terms, this data is not used to train its models.</li>
        <li><b>Razorpay</b>: payments. Razorpay collects your payment details directly; we never see your card, UPI or bank details.</li>
        <li><b>Vercel</b>: hosting, and our Redis database (for your account data and subscription records), provided through Vercel&apos;s marketplace.</li>
      </ul>
      <p>We share information with authorities only if the law requires it.</p>

      <h2>Your choices</h2>
      <ul>
        <li>Change your details anytime in Settings.</li>
        <li>Download a copy of your data, or erase it, from Settings → Your data. Erasing deletes your profile, progress, notes, chats and MUN drafts from your account as well as this device. Clearing your browser&apos;s site data removes the copy on that device only.</li>
        <li>To delete your subscription records, cancel your subscription and email us.</li>
      </ul>

      <h2>Children</h2>
      <p>
        AmmaGPT is built for learners, including school students. If you are under 18, please use it with a parent or guardian&apos;s
        permission. Parents can ask us to delete their child&apos;s records at any time.
      </p>

      <h2>Cookies</h2>
      <p>We use only the cookies needed for sign-in. We don&apos;t use advertising or tracking cookies.</p>

      <h2>Changes</h2>
      <p>If we change how we handle your information, we will update this page and its date, and tell you in the app for important changes.</p>
    </LegalPage>
  );
}
