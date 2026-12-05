import { auth } from "@/auth";
import Link from "next/link";
import { connection } from "next/server";
import { cache, Suspense } from "react";
import { authEnabled } from "@/lib/auth-config";
import { billingEnabled } from "@/lib/billing";

// The page is prerendered; only the sign-in-aware buttons are rendered per request.
const isSignedIn = cache(async () => {
  if (!authEnabled) return false;
  await connection(); // per-request: reading the session cookie
  return Boolean((await auth())?.user);
});

const START = { href: authEnabled ? "/sign-in" : "#get-started", label: billingEnabled ? "Try it free for a day" : "Start learning — it's free" };
const PRICING = "1 day free, then ₹99/month. Cancel anytime.";
const CONTINUE = { href: "/learn", label: "Continue learning →" };

async function HeaderLinks() {
  const signedIn = await isSignedIn();
  return (
    <>
      {authEnabled && !signedIn && (
        <Link href="/sign-in" className="text-muted hover:text-ink">Sign in</Link>
      )}
      <Link href={signedIn ? CONTINUE.href : START.href} className="rounded-full bg-terracotta px-4 py-2 text-white transition hover:brightness-110">
        {signedIn ? "Open AmmaGPT" : "Get started"}
      </Link>
    </>
  );
}

async function PrimaryButton({ className }: { className: string }) {
  const cta = (await isSignedIn()) ? CONTINUE : START;
  return (
    <Link href={cta.href} className={className}>
      {cta.label}
    </Link>
  );
}

async function SetupBanner({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const { setup } = await searchParams;
  if (!setup || authEnabled) return null;
  return (
    <div className="bg-saffron/15 px-4 py-2 text-center text-sm">Sign-in is being set up. AmmaGPT will open for learners very soon. 🪔</div>
  );
}

const HERO_BTN = "rounded-xl bg-terracotta px-6 py-3.5 font-semibold text-white transition hover:brightness-110";
const CLOSE_BTN = "mt-8 inline-block rounded-xl bg-terracotta px-8 py-4 font-semibold text-white transition hover:brightness-110";

const FEATURES = [
  { icon: "💬", title: "Learn by chatting", body: "Ask about anything. Amma explains at your level, in your style, with examples from the things you love." },
  { icon: "📝", title: "Quizzes for your level", body: "Five quick questions on any topic, with a kind explanation for every answer, right or wrong." },
  { icon: "🃏", title: "Flashcards that stick", body: "Memory hooks built from your interests, so a cricket fan remembers fractions as runs and overs." },
  { icon: "🌱", title: "It remembers you", body: "Your quiz scores shape the next lesson. Amma spends more time where you struggle and builds on what you know." },
];

const STEPS = [
  { n: "1", title: "Tell Amma about you", body: "Your level, pace, interests, goals, what you find hard, and the language you want answers in." },
  { n: "2", title: "Ask anything", body: "Homework, exam revision, or something you are curious about. Every answer is shaped for you." },
  { n: "3", title: "Practise and grow", body: "Take quizzes, flip flashcards, and watch your progress. Amma adjusts as you improve." },
];

const LEARNERS = [
  {
    who: "Arjun, 11 · loves cricket · stories",
    reply:
      "Imagine Virat Kohli scores 40 runs, and half of them come from boundaries. That \"half\" is a fraction: ½ of 40 = 20 runs. The bottom number says how many equal parts the innings is split into; the top says how many parts we are talking about. 🏏 Quick check: what is ¼ of 40 runs?",
  },
  {
    who: "Meera, 16 · loves cooking · short & to the point",
    reply:
      "A fraction = part ÷ whole. ¾ cup of flour means the cup is split into 4 equal parts and you use 3. To compare ⅔ and ¾, use a common denominator: 8/12 vs 9/12, so ¾ is bigger. Try: which is more, ⅗ or ⅔?",
  },
];

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <div className="min-h-dvh">
      <Suspense>
        <SetupBanner searchParams={searchParams} />
      </Suspense>

      <header className="mx-auto flex max-w-6xl items-center gap-3 px-5 py-5">
        <Link href="/" className="flex items-center gap-2">
          <span className="text-2xl">🪔</span>
          <span className="font-serif text-xl font-semibold">AmmaGPT</span>
        </Link>
        <nav className="ml-auto flex items-center gap-5 text-sm font-semibold">
          <a href="#how" className="hidden text-muted hover:text-ink sm:inline">How it works</a>
          <a href="#features" className="hidden text-muted hover:text-ink sm:inline">Features</a>
          <Suspense
            fallback={
              <Link href={START.href} className="rounded-full bg-terracotta px-4 py-2 text-white">
                Get started
              </Link>
            }
          >
            <HeaderLinks />
          </Suspense>
        </nav>
      </header>

      {/* Hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-10 md:grid-cols-[1.1fr_1fr] md:pt-16">
        <div>
          <p className="mb-4 inline-block rounded-full bg-saffron/15 px-3 py-1 text-sm font-semibold text-terracotta">An AI tutor made just for you</p>
          <h1 className="font-serif text-5xl font-semibold leading-[1.05] md:text-6xl">
            Learning, the way <span className="text-terracotta">Amma</span> would teach you.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted">
            AmmaGPT is a patient, encouraging tutor that shapes every lesson, quiz and flashcard around who you are: your level, your pace, your
            interests and your language.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Suspense fallback={<Link href={START.href} className={HERO_BTN}>{START.label}</Link>}>
              <PrimaryButton className={HERO_BTN} />
            </Suspense>
            <a href="#see" className="rounded-xl border border-line bg-paper px-6 py-3.5 font-semibold transition hover:border-saffron">
              See how it adapts
            </a>
          </div>
          <p className="mt-4 text-sm text-muted">
            {billingEnabled && <><b className="text-ink">{PRICING}</b> · </>}Works in English, Hindi, Tamil, Telugu and many more.
          </p>
        </div>

        <div className="relative">
          <div className="absolute -inset-4 -z-10 rounded-[2.5rem] bg-saffron/10" />
          <div className="space-y-3 rounded-3xl border border-line bg-paper p-5 shadow-sm">
            <div className="ml-auto max-w-[80%] rounded-2xl bg-terracotta px-4 py-2.5 text-white">Why does the moon change shape?</div>
            <div className="flex gap-2">
              <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-saffron/15">🪔</div>
              <div className="rounded-2xl border border-line px-4 py-2.5 text-[15px] leading-relaxed">
                Lovely question, Priya! 🌙 Think of a cricket ball under a single floodlight. The ball is always half-lit, but as you walk around
                it you see more or less of the bright half. The Moon works the same way as it circles Earth: that&apos;s why we see phases.
                <span className="mt-2 block font-semibold">Can you guess which phase we see when the Moon is between us and the Sun?</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pl-10 text-xs">
              <span className="rounded-full bg-saffron/15 px-2.5 py-1">Beginner</span>
              <span className="rounded-full bg-saffron/15 px-2.5 py-1">Stories &amp; analogies</span>
              <span className="rounded-full bg-saffron/15 px-2.5 py-1">Loves cricket</span>
            </div>
          </div>
        </div>
      </section>

      {/* Same question, different learners */}
      <section id="see" className="border-y border-line bg-paper py-20">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="text-center font-serif text-4xl font-semibold">One question. Two learners. Two answers.</h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-muted">
            Both asked <b className="text-ink">&ldquo;What is a fraction?&rdquo;</b> Here&apos;s how Amma answers each of them.
          </p>
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {LEARNERS.map((l) => (
              <div key={l.who} className="rounded-3xl border border-line bg-cream p-6">
                <p className="text-sm font-semibold text-terracotta">{l.who}</p>
                <p className="mt-3 leading-relaxed">{l.reply}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-6xl px-5 py-20">
        <h2 className="text-center font-serif text-4xl font-semibold">How it works</h2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.n} className="rounded-3xl border border-line bg-paper p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-terracotta font-serif text-lg font-semibold text-white">{s.n}</div>
              <h3 className="mt-4 font-serif text-xl font-semibold">{s.title}</h3>
              <p className="mt-2 text-muted">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="bg-paper py-20">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="text-center font-serif text-4xl font-semibold">Everything you need to learn well</h2>
          <div className="mt-10 grid gap-5 sm:grid-cols-2">
            {FEATURES.map((f) => (
              <div key={f.title} className="flex gap-4 rounded-3xl border border-line bg-cream p-6">
                <div className="text-3xl">{f.icon}</div>
                <div>
                  <h3 className="font-serif text-xl font-semibold">{f.title}</h3>
                  <p className="mt-1 text-muted">{f.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Closing CTA */}
      <section id="get-started" className="mx-auto max-w-4xl px-5 py-20 text-center">
        <div className="text-5xl">🪔</div>
        <h2 className="mt-4 font-serif text-4xl font-semibold">Ready to learn your way?</h2>
        <p className="mx-auto mt-3 max-w-xl text-muted">
          Sign in with Google, tell Amma a little about yourself, and start learning in under a minute. Your profile stays private to you.
        </p>
        {billingEnabled && <p className="mt-2 font-semibold text-terracotta">{PRICING}</p>}
        {authEnabled ? (
          <Suspense fallback={<Link href={START.href} className={CLOSE_BTN}>{START.label}</Link>}>
            <PrimaryButton className={CLOSE_BTN} />
          </Suspense>
        ) : (
          <p className="mt-8 inline-block rounded-xl border border-line bg-paper px-6 py-4 font-semibold">Sign-ups open very soon.</p>
        )}
      </section>

      <footer className="border-t border-line py-8 text-center text-sm text-muted">
        <p>
          <span className="font-serif font-semibold text-ink">AmmaGPT</span> · Learning, made just for you · © 2026
        </p>
        <p className="mt-1">AmmaGPT can make mistakes. Check important facts with a teacher or textbook.</p>
      </footer>
    </div>
  );
}
