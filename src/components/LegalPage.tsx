import Link from "next/link";
import Logo from "@/components/Logo";
import { CONTACT_EMAIL, FEEDBACK_EMAIL, LEGAL_LINKS } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="border-t border-line py-8 text-center text-sm text-muted">
      <p>
        <span className="font-serif font-semibold text-ink">AmmaGPT</span> · Learning, made just for you · © 2026
      </p>
      <nav className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1">
        {LEGAL_LINKS.map((l) => (
          <Link key={l.href} href={l.href} className="hover:text-ink">{l.label}</Link>
        ))}
        <a href={`mailto:${FEEDBACK_EMAIL}?subject=AmmaGPT%20feedback`} className="hover:text-ink">Send feedback</a>
      </nav>
      <p className="mt-2">AmmaGPT can make mistakes. Check important facts with a teacher or textbook.</p>
    </footer>
  );
}

/** Shared layout for Terms, Privacy, Refunds and Contact. */
export default function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-3xl items-center gap-2 px-5 py-5">
        <Link href="/" className="flex items-center gap-2">
          <Logo size={36} />
          <span className="font-serif text-xl font-semibold">AmmaGPT</span>
        </Link>
      </header>
      <main className="mx-auto max-w-3xl px-5 pb-16">
        <h1 className="font-serif text-4xl font-semibold">{title}</h1>
        <p className="mt-1 text-sm text-muted">Last updated {updated}</p>
        <div className="legal mt-8 space-y-4 leading-relaxed">{children}</div>
        <p className="mt-10 text-sm text-muted">
          Questions? Write to <a className="text-terracotta underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
