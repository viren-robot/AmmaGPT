import Logo from "@/components/Logo";
export default function Making({ what, topic }: { what: string; topic: string }) {
  return (
    <div className="mx-auto max-w-xl px-5 py-20 text-center">
      <Logo size={80} className="mx-auto animate-pulse" />
      <p className="mt-4 font-serif text-2xl font-semibold">Amma is making {what}…</p>
      <p className="mt-1 text-muted">From your note “{topic}”</p>
    </div>
  );
}
