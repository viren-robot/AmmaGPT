export default function Making({ what, topic }: { what: string; topic: string }) {
  return (
    <div className="mx-auto max-w-xl px-5 py-20 text-center">
      <div className="animate-pulse text-5xl">🪔</div>
      <p className="mt-4 font-serif text-2xl font-semibold">Amma is making {what}…</p>
      <p className="mt-1 text-muted">From your note “{topic}”</p>
    </div>
  );
}
