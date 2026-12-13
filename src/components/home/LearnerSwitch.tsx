"use client";
import { useState } from "react";

type Learner = { name: string; who: string; reply: string };

/** "Same question" section: switch between two children to compare Amma's answers. */
export default function LearnerSwitch({ learners }: { learners: Learner[] }) {
  const [i, setI] = useState(0);
  const l = learners[i];
  return (
    <div className="mx-auto mt-8 max-w-2xl">
      <div className="mx-auto flex w-fit rounded-full border border-line bg-cream p-1" role="tablist" aria-label="Choose a child">
        {learners.map((x, k) => (
          <button
            key={x.name}
            role="tab"
            aria-selected={k === i}
            onClick={() => setI(k)}
            className={`rounded-full px-5 py-2.5 text-sm font-semibold transition ${k === i ? "bg-terracotta text-white shadow-sm" : "text-muted"}`}
          >
            {x.name}
          </button>
        ))}
      </div>
      <div key={i} className="mt-5 animate-[fadeUp_.25s_ease-out] rounded-3xl border border-line bg-cream p-6">
        <p className="text-sm font-semibold text-terracotta">{l.who}</p>
        <p className="mt-3 leading-relaxed">{l.reply}</p>
      </div>
    </div>
  );
}
