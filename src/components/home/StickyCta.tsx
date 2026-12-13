"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

/** On phones, a "Try free" bar slides up from the bottom once the visitor scrolls past the hero. */
export default function StickyCta({ href, label, note }: { href: string; label: string; note?: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const on = () => setShow(window.scrollY > 520 && window.innerHeight + window.scrollY < document.body.scrollHeight - 400);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 px-4 pt-3 pb-safe-3 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] backdrop-blur transition-transform duration-300 sm:hidden ${
        show ? "translate-y-0" : "translate-y-full"
      }`}
      aria-hidden={!show}
    >
      <div className="flex items-center gap-3">
        {note && <p className="flex-1 text-sm leading-tight text-muted">{note}</p>}
        <Link href={href} tabIndex={show ? 0 : -1} className="flex-1 rounded-xl bg-terracotta py-3.5 text-center font-semibold text-white active:scale-[0.98]">
          {label}
        </Link>
      </div>
    </div>
  );
}
