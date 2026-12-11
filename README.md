# 🪔 AmmaGPT

**A learning tool where everything is made just for you.** AmmaGPT is a warm, patient AI tutor that teaches the way a loving mother would. It encourages you, never talks down to you, and shapes every lesson around who *you* are.

## The website

- `/`: public homepage explaining AmmaGPT, with sign-up and sign-in buttons.
- `/learn`: the app itself (signed-in users only).
- `/sign-in`: "Continue with Google".

Until Google sign-in is configured, the homepage stays up and the app pages show that sign-in is being set up, so a fresh deploy never looks broken.

## What it does

- **Learn**: chat with Amma about any subject. Answers match your level, pace and learning style, use your interests for examples (cricket, cooking, space…), and come in your chosen language.
- **Quiz**: quizzes on any topic, pitched at your level, with kind explanations for every answer.
- **Flashcards**: flip cards with memory hooks drawn from what you love.
- **MUN mode**: enter your committee, country and agenda, and upload your research guide (PDF or text). Amma drafts an opening speech timed to your speaking slot and a resolution in UN format (preambulatory and operative clauses), plus key facts, likely points of information with replies, and a practice timer. It's a draft to learn from and rewrite in your own words.
- **Sign in with Google**: every learner signs in with their Google account (OAuth 2.0), so a family can share one device and each person keeps their own profile and progress.
- **Notes**: write notes (Markdown supported) and find them anytime with search and subject filters. Amma reads your notes in every chat, so you can ask "what did I write about photosynthesis?", and each note has **Ask Amma**, **Quiz me** and **Flashcards** buttons.
- **Settings**: your name, grade, school, board, city and subjects, plus how you like to learn. Amma follows your grade and board's syllabus. Also: your Google account, sign out, download or erase your data.
- **My progress**: topics studied, quiz history and average score. Amma reads this history, so she spends more time on what you find hard and builds on what you know.

### How it personalises

On first launch you fill in a short profile: name, age or stage, level, learning style, pace, interests, goals, what you find hard, and language. Every request sends that profile plus your learning history to the server. There it becomes the tutor's instructions (see `src/lib/profile.ts`). Profile and progress are stored in your browser (`localStorage`) under your account ID. Sign-in protects the app and every AI route, so only signed-in users can use the AI. Sessions are kept in a signed, encrypted cookie, so there's no database.

## Run it locally

```bash
npm install
cp .env.example .env.local
```

Fill in `AUTH_GOOGLE_SECRET`, `AUTH_SECRET` and `AI_GATEWAY_API_KEY` in `.env.local`. In Google Cloud Console, add `http://localhost:3000/api/auth/callback/google` as an authorised redirect URI. Then:

```bash
npm run dev
```

Open http://localhost:3000.

## Deploy to Vercel

1. **Import the repo**: in the Vercel dashboard, choose **Add New → Project**, pick `AmmaGPT` from GitHub, and click **Deploy**. Every push to `main` then redeploys automatically, and other branches get preview URLs.
2. **Google sign-in**: in Vercel → Settings → Environment Variables, set `AUTH_GOOGLE_ID` (the OAuth client ID), `AUTH_GOOGLE_SECRET` (the client secret) and `AUTH_SECRET` (`openssl rand -base64 32`). In Google Cloud Console → APIs & Services → Credentials → your OAuth 2.0 client, add:
   - Authorised JavaScript origin: `https://<your-domain>`
   - Authorised redirect URI: `https://<your-domain>/api/auth/callback/google`

   On the OAuth consent screen, publish the app (or add test users) so anyone can sign in.
3. **AI**: either set `ANTHROPIC_API_KEY` (Amma calls Anthropic directly, billed to your Anthropic account), or set nothing and use Vercel AI Gateway, which authenticates with the project's OIDC token (enable it under dashboard → **AI Gateway**).
4. **Payments (optional): 10 days free, then from ₹99.** Billing turns on only when all of these exist; until then AmmaGPT is free.
   - Vercel → Storage / Marketplace → add **Upstash Redis** to the project (adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`). It stores each learner's free-day start and subscription.
   - Razorpay Dashboard → Subscriptions → **Plans** → create a monthly plan for ₹99 and copy its `plan_…` id into `RAZORPAY_PLAN_ID`.
   - Razorpay Dashboard → Account & Settings → **API Keys** → set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` (test-mode keys first, live keys once your account is activated).

   Plans: ₹99/month (Razorpay Subscription, auto-renews), or one-time passes of ₹499 for 6 months and ₹899 for a year (Razorpay Orders, no renewal; a pass bought during the free trial starts when it ends, and passes stack). Learners get 10 days free from their first sign-in (once per account). After that, Learn, Quiz and Flashcards show a paywall (notes, progress and settings stay usable), and the AI routes return `402`. Checkout uses Razorpay (UPI, Google Pay, cards, net banking). Learners can cancel from Settings and keep access until the paid month ends.
5. **Redeploy** (Deployments → ⋯ → Redeploy) so the new variables take effect.

AmmaGPT calls models through the [Vercel AI Gateway](https://vercel.com/ai-gateway). Create a key in the Vercel dashboard (AI Gateway → API Keys) and set `AI_GATEWAY_API_KEY`. When deployed on Vercel, the project's OIDC token authenticates automatically. To choose another model, set `AMMAGPT_MODEL` (default `anthropic/claude-sonnet-5.5`, or `claude-sonnet-5-5` when `ANTHROPIC_API_KEY` is set).

## Stack

Next.js 16 (App Router) · Auth.js (Google OAuth) · AI SDK 7 (`streamText`, structured output with `Output.object`) · Tailwind CSS 4 · Zod

```
src/lib/profile.ts        learner profile schema, persona, personalised context
src/lib/store.ts          per-account profile & progress store (browser)
src/app/page.tsx          public homepage
src/app/learn             the app (Learn, Quiz, Flashcards, My progress)
src/proxy.ts              requires sign-in for app pages
src/auth.ts               Google OAuth sign-in (Auth.js, cookie sessions)
src/app/sign-in           "Continue with Google" page
src/app/api/chat          streaming tutor chat
src/app/api/quiz          personalised quiz generation
src/app/api/flashcards    personalised flashcard generation
src/components/           Chat, Notes, Quiz, Flashcards, Settings, profile form (Onboarding.tsx)
```
