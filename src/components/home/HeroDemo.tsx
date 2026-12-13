"use client";
import { useEffect, useState } from "react";
import Logo from "@/components/Logo";

/** Example conversations a visitor can tap through. Each shows how Amma adapts to a different child. */
const DEMOS = [
  {
    chip: "🌙 Moon phases",
    ask: "I didn't understand why the moon changes shape 😕",
    answer:
      "No problem, Priya, let's figure it out together! 🌙 Think of a cricket ball under a single floodlight. The ball is always half-lit, but as you walk around it you see more or less of the bright half. The Moon works the same way as it circles Earth.",
    check: "Can you guess which phase we see when the Moon is between us and the Sun?",
    tags: ["Class 6 · CBSE Science", "Learns with stories", "Loves cricket"],
  },
  {
    chip: "⚖️ Equations",
    ask: "Why do we do the same thing to both sides of an equation?",
    answer:
      "Great question, Kabir! ⚖️ Picture the weighing scale in your kitchen with equal weights on both pans. An equation is that balanced scale. If you take 5 g off one pan, you must take 5 g off the other or it tips. So in x + 5 = 12, subtract 5 from both sides and you get x = 7.",
    check: "Your turn: what is x in x + 3 = 10?",
    tags: ["Class 7 · ICSE Maths", "Short and clear", "Loves cooking"],
  },
  {
    chip: "🍃 Photosynthesis (Hindi)",
    ask: "Photosynthesis samjhao na 🙏",
    answer:
      "Bilkul, Ananya! 🍃 Paudhe apna khana khud banate hain. Patte dhoop, paani aur hawa ki carbon dioxide se glucose banate hain, aur oxygen bahar chhodte hain. Socho, har patta ek chhoti si kitchen hai jo dhoop se chalti hai. ☀️",
    check: "Batao: paudhe ko khana banane ke liye kaun si teen cheezein chahiye?",
    tags: ["Class 7 · State board", "Hindi + English", "Loves gardening"],
  },
];

/** The hero chat: tap a topic to watch Amma answer it for a different child. */
export default function HeroDemo() {
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(DEMOS[0].answer.length);
  const d = DEMOS[i];

  // Type the answer out after a topic is tapped (the first one is shown in full).
  useEffect(() => {
    if (shown >= d.answer.length) return;
    const id = setTimeout(() => setShown((n) => n + 3), 16);
    return () => clearTimeout(id);
  }, [shown, d.answer.length]);

  const pick = (k: number) => {
    setI(k);
    setShown(window.matchMedia("(prefers-reduced-motion: reduce)").matches ? Infinity : 0);
  };

  const done = shown >= d.answer.length;
  return (
    <div className="relative">
      <div className="absolute -inset-4 -z-10 rounded-[2.5rem] bg-saffron/10" />
      <div className="rounded-3xl border border-line bg-paper p-4 shadow-sm sm:p-5">
        <p className="mb-2 text-xs font-semibold text-muted">Tap a topic to see Amma teach:</p>
        <div className="no-scrollbar -mx-1 mb-4 flex gap-2 overflow-x-auto px-1" role="tablist" aria-label="Example topics">
          {DEMOS.map((x, k) => (
            <button
              key={x.chip}
              role="tab"
              aria-selected={k === i}
              onClick={() => pick(k)}
              className={`shrink-0 rounded-full border px-3 py-2 text-sm font-semibold transition active:scale-95 ${
                k === i ? "border-terracotta bg-terracotta text-white" : "border-line bg-cream hover:border-saffron"
              }`}
            >
              {x.chip}
            </button>
          ))}
        </div>
        <div className="space-y-3" aria-live="polite">
          <div className="ml-auto max-w-[85%] rounded-2xl bg-terracotta px-4 py-2.5 text-white">{d.ask}</div>
          <div className="flex gap-2">
            <Logo size={32} className="mt-1 shrink-0" />
            <div className="min-h-[11rem] rounded-2xl border border-line px-4 py-2.5 text-[15px] leading-relaxed">
              {d.answer.slice(0, shown)}
              {!done && <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-terracotta align-middle" />}
              {done && <span className="mt-2 block font-semibold">{d.check}</span>}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 pl-10 text-xs">
            {d.tags.map((t) => (
              <span key={t} className="rounded-full bg-saffron/15 px-2.5 py-1">{t}</span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
