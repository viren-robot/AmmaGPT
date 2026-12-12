import { auth } from "@/auth";
import Link from "next/link";
import { connection } from "next/server";
import { cache, Suspense } from "react";
import { authEnabled } from "@/lib/auth-config";
import { billingEnabled } from "@/lib/billing";
import { SiteFooter } from "@/components/LegalPage";
import Image from "next/image";
import Logo from "@/components/Logo";

// The page is prerendered; only the sign-in-aware buttons are rendered per request.
const isSignedIn = cache(async () => {
  if (!authEnabled) return false;
  await connection(); // per-request: reading the session cookie
  return Boolean((await auth())?.user);
});

const START = { href: authEnabled ? "/sign-in" : "#get-started", label: "Start learning — it's just ₹99" };
const PRICING = "10 days free, then ₹99 for a month, ₹499 for 6 months or ₹899 a year.";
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
  const { setup, invited } = await searchParams;
  if (invited && billingEnabled)
    return (
      <div className="bg-leaf/15 px-4 py-2 text-center text-sm">
        🎁 A friend invited you! Sign up to get <b>10 days free</b>, then <b>20% off your first plan</b>.
      </div>
    );
  if (!setup || authEnabled) return null;
  return (
    <div className="bg-saffron/15 px-4 py-2 text-center text-sm">Sign-in is being set up. AmmaGPT will open for learners very soon. 🪔</div>
  );
}

const HERO_BTN = "rounded-xl bg-terracotta px-6 py-3.5 font-semibold text-white transition hover:brightness-110";
const CLOSE_BTN = "mt-8 inline-block rounded-xl bg-terracotta px-8 py-4 font-semibold text-white transition hover:brightness-110";

const BENEFITS = [
  { icon: "📚", title: "Follows your child's syllabus", body: "Set their grade and board once (CBSE, ICSE, State board, IB or IGCSE) and every explanation, quiz and revision card matches what they're studying in class." },
  { icon: "🎯", title: "Finds weak spots early", body: "Quick quizzes show exactly which topics your child is struggling with. Amma then spends more time there, before it shows up in exam marks." },
  { icon: "🧠", title: "Real understanding, not rote learning", body: "Concepts are explained with examples from what your child loves (cricket, cooking, games) and checked with a question, so the idea truly clicks." },
  { icon: "✏️", title: "Guides homework, doesn't do it", body: "Amma teaches the method step by step and lets your child try each step, so they learn to solve it themselves rather than copying an answer." },
  { icon: "💛", title: "Builds confidence", body: "Kind, encouraging and never scolding. Children who are shy to ask questions in class can ask Amma anything, as many times as they need." },
  { icon: "🕘", title: "Help whenever they study", body: "Late-evening doubts, weekend revision, the night before a test: Amma is there 24×7, in English, Hindi, Tamil, Telugu and many more languages." },
];

const EVENING = [
  { n: "1", title: "Clear today's doubts", body: "Your child asks about anything from class they didn't understand. Amma explains it simply, at their level, and checks they've got it." },
  { n: "2", title: "Practise with a quick quiz", body: "Five questions on the topic, pitched at the right level, with a kind explanation for every answer, right or wrong." },
  { n: "3", title: "Practise chapter by chapter", body: "Textbook-style questions for any chapter (MCQs, short and long answers, numericals) with model answers, plus flashcards and quizzes from their own notes." },
  { n: "4", title: "You get a weekly report", body: "A simple weekly summary of topics studied, quiz scores, strengths and what needs practice, ready to share on WhatsApp." },
];

const LEARNERS = [
  {
    who: "Arjun, Class 6 · loves cricket · learns best with stories",
    reply:
      "Imagine Virat Kohli scores 40 runs, and half of them come from boundaries. That \"half\" is a fraction: ½ of 40 = 20 runs. The bottom number says how many equal parts the innings is split into; the top says how many parts we are talking about. 🏏 Quick check: what is ¼ of 40 runs?",
  },
  {
    who: "Meera, Class 10 · loves cooking · likes it short and to the point",
    reply:
      "A fraction = part ÷ whole. ¾ cup of flour means the cup is split into 4 equal parts and you use 3. To compare ⅔ and ¾, use a common denominator: 8/12 vs 9/12, so ¾ is bigger. Try: which is more, ⅗ or ⅔?",
  },
];

const PLAN_CARDS = [
  { label: "1 month", price: "₹99", note: "Try a month. Pay once.", best: false },
  { label: "6 months", price: "₹499", note: "About ₹83 a month. Save ₹95.", best: false },
  { label: "1 year", price: "₹899", note: "About ₹75 a month. Save ₹289.", best: true },
];

const FAQS = [
  {
    q: "Will it just do my child's homework for them?",
    a: "No. Amma is built to teach: she explains the method step by step, asks your child to try each step, and checks their understanding with questions. She gives a full worked answer only when your child asks her to check their work or is stuck after trying.",
  },
  { q: "Which classes and boards does it cover?", a: "From primary school to Class 12 and beyond, for CBSE, ICSE, State boards, IB and IGCSE. Your child picks their grade, board and subjects, and Amma follows that syllabus." },
  { q: "How can I see how my child is doing?", a: "Open the Progress page on your child's account. A weekly report shows the topics they studied, quiz scores, what they're doing well in and what needs more practice, and you can share it on WhatsApp in one tap." },
  { q: "Is it safe and private?", a: "Your child's notes, chats, MUN drafts, profile and progress are saved privately to their own account, so they're available on any device they sign in on. Only they can see them. We never sell data or show ads, and you can erase everything from Settings anytime. Questions are sent to our AI provider only to write Amma's answers. Read our privacy policy for the full details." },
  { q: "How much does it cost?", a: "The first 10 days are free (once per account). After that, choose ₹99 for 1 month, or save with ₹499 for 6 months or ₹899 for a year. Every plan is a single payment with no auto-renewal and no AutoPay, so you're never charged by surprise. Every plan covers every subject." },
  { q: "Can it make mistakes?", a: "Like any AI, it occasionally can. Amma is told to say when she isn't sure, and we suggest checking important facts with your child's teacher or textbook." },
];

/** Campaign cards shown in a sideways-scrolling strip under the hero. */
const GALLERY = [
  { src: "/ads/homework-battles.png", w: 1080, h: 1920, alt: "Tired of evening homework battles? Try AmmaGPT free for 10 days at ammagpt.com" },
  { src: "/ads/evening-homework.png", w: 480, h: 600, alt: "Evening homework battle? Turn daily school stress into quiet confidence with a gentle home tutor" },
  { src: "/ads/personalised-tutoring.png", w: 1080, h: 1920, alt: "Personalized AI tutoring for kids: follows CBSE, ICSE, State boards and IB" },
  { src: "/ads/stories.png", w: 1080, h: 1350, alt: "Story-led mastery: hard topics explained with simple stories and examples" },
  { src: "/ads/quizzes-progress.png", w: 1080, h: 1350, alt: "Quick quizzes and progress: weekly reports keep parents informed" },
  { src: "/ads/calm-evenings.png", w: 1080, h: 1350, alt: "Calm, confident study evenings. Start your 10-day free trial" },
  { src: "/ads/invite-friend.png", w: 1080, h: 1920, alt: "Invite a friend: they get 20% off their first plan, you get 1 month free" },
  { src: "/ads/share-code.png", w: 1080, h: 1920, alt: "Share your referral code from Settings with fellow parents" },
];

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <div className="min-h-dvh">
      <Suspense>
        <SetupBanner searchParams={searchParams} />
      </Suspense>

      <header className="mx-auto flex max-w-6xl items-center gap-3 px-5 py-5">
        <Link href="/" className="flex items-center gap-2">
          <Logo size={36} />
          <span className="font-serif text-xl font-semibold">AmmaGPT</span>
        </Link>
        <nav className="ml-auto flex items-center gap-5 text-sm font-semibold">
          <a href="#why" className="hidden text-muted hover:text-ink sm:inline">Why AmmaGPT</a>
          <a href="#how" className="hidden text-muted hover:text-ink md:inline">How it works</a>
          <a href="#pricing" className="hidden text-muted hover:text-ink sm:inline">Pricing</a>
          <a href="#faq" className="hidden text-muted hover:text-ink md:inline">Questions</a>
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
          <p className="mb-4 inline-block rounded-full bg-saffron/15 px-3 py-1 text-sm font-semibold text-terracotta">For parents who want their child to do better at school</p>
          <h1 className="font-serif text-5xl font-semibold leading-[1.05] md:text-6xl">
            A home tutor for your child, <span className="text-terracotta">every evening.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted">
            AmmaGPT is personalised to your child&apos;s curriculum. It follows their grade and board (CBSE, ICSE, State boards, IB, IGCSE), explains every topic the way{" "}
            <i>they</i> understand, spots the topics they find hard with quick quizzes, and helps them revise until it clicks. So they walk into
            class confident, and into exams prepared.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Suspense fallback={<Link href={START.href} className={HERO_BTN}>{START.label}</Link>}>
              <PrimaryButton className={HERO_BTN} />
            </Suspense>
            <a href="#see" className="rounded-xl border border-line bg-paper px-6 py-3.5 font-semibold transition hover:border-saffron">
              See how it teaches
            </a>
          </div>
          <p className="mt-4 text-sm text-muted">
            {billingEnabled && <><b className="text-ink">{PRICING}</b> · </>}CBSE · ICSE · State boards · IB · IGCSE
          </p>
        </div>

        <div className="relative">
          <div className="absolute -inset-4 -z-10 rounded-[2.5rem] bg-saffron/10" />
          <div className="space-y-3 rounded-3xl border border-line bg-paper p-5 shadow-sm">
            <div className="ml-auto max-w-[80%] rounded-2xl bg-terracotta px-4 py-2.5 text-white">I didn&apos;t understand why the moon changes shape 😕</div>
            <div className="flex gap-2">
              <Logo size={32} className="mt-1" />
              <div className="rounded-2xl border border-line px-4 py-2.5 text-[15px] leading-relaxed">
                No problem, Priya, let&apos;s figure it out together! 🌙 Think of a cricket ball under a single floodlight. The ball is always
                half-lit, but as you walk around it you see more or less of the bright half. The Moon works the same way as it circles Earth.
                <span className="mt-2 block font-semibold">Can you guess which phase we see when the Moon is between us and the Sun?</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pl-10 text-xs">
              <span className="rounded-full bg-saffron/15 px-2.5 py-1">Class 6 · CBSE Science</span>
              <span className="rounded-full bg-saffron/15 px-2.5 py-1">Learns with stories</span>
              <span className="rounded-full bg-saffron/15 px-2.5 py-1">Loves cricket</span>
            </div>
          </div>
        </div>
      </section>

      {/* Campaign cards */}
      <section aria-label="AmmaGPT at a glance" className="pb-16">
        <div className="no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2">
          {GALLERY.map((g) => (
            <Image
              key={g.src}
              src={g.src}
              width={g.w}
              height={g.h}
              alt={g.alt}
              sizes="260px"
              className="h-[360px] w-auto shrink-0 snap-center rounded-3xl border border-line shadow-sm md:h-[420px]"
            />
          ))}
        </div>
      </section>

      {/* Benefits for parents */}
      <section id="why" className="bg-paper py-20">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="text-center font-serif text-4xl font-semibold">How AmmaGPT helps your child do better at school</h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-muted">
            Every child learns differently. Classrooms can&apos;t always slow down for one child. Amma can.
          </p>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {BENEFITS.map((f) => (
              <div key={f.title} className="rounded-3xl border border-line bg-cream p-6">
                <div className="text-3xl">{f.icon}</div>
                <h3 className="mt-3 font-serif text-xl font-semibold">{f.title}</h3>
                <p className="mt-1 text-muted">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* A study evening */}
      <section id="how" className="mx-auto max-w-6xl px-5 py-20">
        <h2 className="text-center font-serif text-4xl font-semibold">What a study evening with Amma looks like</h2>
        <div className="mt-10 grid gap-5 md:grid-cols-4">
          {EVENING.map((s) => (
            <div key={s.n} className="rounded-3xl border border-line bg-paper p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-terracotta font-serif text-lg font-semibold text-white">{s.n}</div>
              <h3 className="mt-4 font-serif text-xl font-semibold">{s.title}</h3>
              <p className="mt-2 text-muted">{s.body}</p>
            </div>
          ))}
        </div>
        <p className="mt-8 text-center text-muted">
          Preparing for a debate or Model UN? <b className="text-ink">MUN mode</b> turns a research guide into a speech draft, a resolution and
          practice questions.
        </p>
      </section>

      {/* Same question, different learners */}
      <section id="see" className="border-y border-line bg-paper py-20">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="text-center font-serif text-4xl font-semibold">Same question. Explained the way each child learns.</h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-muted">
            Both children asked <b className="text-ink">&ldquo;What is a fraction?&rdquo;</b> Here&apos;s how Amma answered each of them.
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

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-5xl px-5 py-20 text-center">
        <h2 className="font-serif text-4xl font-semibold">Every subject. Every evening. About ₹3 a day.</h2>
        <p className="mx-auto mt-3 max-w-2xl text-muted">
          Start with <b className="text-ink">10 days free</b>. Then pick a plan. Each one covers every subject, with unlimited questions, quizzes,
          chapter practice and weekly reports. You pay once: no AutoPay, no auto-renewal.
        </p>
        <div className="mt-10 grid gap-4 text-left sm:grid-cols-3">
          {PLAN_CARDS.map((c) => (
            <div key={c.label} className={`relative rounded-3xl border-2 bg-paper p-6 ${c.best ? "border-terracotta shadow-md" : "border-line"}`}>
              {c.best && <span className="absolute -top-3 right-5 rounded-full bg-leaf px-3 py-1 text-xs font-bold text-white">Best value</span>}
              <p className="text-sm font-semibold text-muted">{c.label}</p>
              <p className="mt-1 font-serif text-4xl font-semibold">{c.price}</p>
              <p className="mt-1 text-sm text-muted">{c.note}</p>
            </div>
          ))}
        </div>
        <div className="mt-8">
          <Suspense fallback={<Link href={START.href} className={HERO_BTN}>Try it free for 10 days</Link>}>
            <PrimaryButton className={HERO_BTN} />
          </Suspense>
        </div>
        <p className="mt-4 text-sm text-muted">🎁 Got a referral code from a friend? Enter it when you choose a plan for 20% off.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2 text-sm">
          {["🔒 Private, never sold", "🚫 No ads", "💳 No AutoPay, no surprise charges", "🗣️ Many Indian languages"].map((t) => (
            <span key={t} className="rounded-full border border-line bg-paper px-3 py-1.5">{t}</span>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="bg-paper py-20">
        <div className="mx-auto max-w-3xl px-5">
          <h2 className="text-center font-serif text-4xl font-semibold">Questions parents ask</h2>
          <div className="mt-8 space-y-3">
            {FAQS.map((f) => (
              <details key={f.q} className="group rounded-2xl border border-line bg-cream p-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                  {f.q}
                  <span className="text-terracotta transition group-open:rotate-45">＋</span>
                </summary>
                <p className="mt-3 text-muted">
                  {f.a}
                  {f.q.startsWith("Is it safe") && (
                    <> <Link href="/privacy" className="text-terracotta underline">Privacy policy</Link></>
                  )}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Closing CTA */}
      <section id="get-started" className="mx-auto max-w-4xl px-5 py-20 text-center">
        <Logo size={96} className="mx-auto" />
        <h2 className="mt-4 font-serif text-4xl font-semibold">Give your child a head start this term.</h2>
        <p className="mx-auto mt-3 max-w-xl text-muted">
          Sign in with Google, tell Amma your child&apos;s grade, board (CBSE, ICSE, State boards, IB, IGCSE) and interests, and they can start learning in under a minute.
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

      <SiteFooter />
    </div>
  );
}
