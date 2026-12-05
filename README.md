# 🪔 AmmaGPT

**A learning tool where everything is made just for you.** AmmaGPT is a warm, patient AI tutor that teaches the way a loving mother would. It encourages you, never talks down to you, and shapes every lesson around who *you* are.

## What it does

- **Learn**: chat with Amma about any subject. Answers match your level, pace and learning style, use your interests for examples (cricket, cooking, space…), and come in your chosen language.
- **Quiz**: quizzes on any topic, pitched at your level, with kind explanations for every answer.
- **Flashcards**: flip cards with memory hooks drawn from what you love.
- **My progress**: topics studied, quiz history and average score. Amma reads this history, so she spends more time on what you find hard and builds on what you know.

### How it personalises

On first launch you fill in a short profile: name, age or stage, level, learning style, pace, interests, goals, what you find hard, and language. Every request sends that profile plus your learning history to the server. There it becomes the tutor's instructions (see `src/lib/profile.ts`). Profile and progress are stored **only in your browser** (`localStorage`). There are no accounts and no database.

## Run it

```bash
npm install
cp .env.example .env.local   # then add your AI Gateway key
npm run dev
```

Open http://localhost:3000.

AmmaGPT calls models through the [Vercel AI Gateway](https://vercel.com/ai-gateway). Create a key in the Vercel dashboard (AI Gateway → API Keys) and set `AI_GATEWAY_API_KEY`. When deployed on Vercel, the project's OIDC token authenticates automatically. To choose another model, set `AMMAGPT_MODEL` (default `anthropic/claude-sonnet-5.5`).

## Stack

Next.js 16 (App Router) · AI SDK 7 (`streamText`, structured output with `Output.object`) · Tailwind CSS 4 · Zod

```
src/lib/profile.ts        learner profile schema, persona, personalised context
src/lib/store.ts          browser-only profile & progress store
src/app/api/chat          streaming tutor chat
src/app/api/quiz          personalised quiz generation
src/app/api/flashcards    personalised flashcard generation
src/components/           Onboarding, Chat, Quiz, Flashcards, TopicPicker
```
