import Link from "next/link";
import Logo from "@/components/Logo";

export default function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh md:grid-cols-2">
      <section className="hidden flex-col justify-center gap-6 bg-terracotta p-12 text-white md:flex">
        <Link href="/" className="inline-block"><Logo size={96} /></Link>
        <h1 className="font-serif text-5xl font-semibold leading-tight">Learning, made just for you.</h1>
        <p className="max-w-md text-lg text-white/85">
          AmmaGPT is personalised to your curriculum, and teaches the way a loving mother would, shaping every lesson, quiz and flashcard around who you are.
        </p>
      </section>
      <section className="flex flex-col items-center justify-center gap-6 p-6">
        <Link href="/" className="flex items-center gap-2 md:hidden">
          <Logo size={40} />
          <span className="font-serif text-2xl font-semibold">AmmaGPT</span>
        </Link>
        {children}
      </section>
    </div>
  );
}
