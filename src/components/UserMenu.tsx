"use client";
import { useEffect, useRef, useState } from "react";
import { signOutAction } from "@/app/actions";
import type { SessionUser } from "./LearnApp";

export default function UserMenu({ user }: { user: SessionUser }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const initial = (user.name || "?").charAt(0).toUpperCase();
  return (
    <div ref={ref} className="relative shrink-0">
      <button onClick={() => setOpen((o) => !o)} className="block h-9 w-9 overflow-hidden rounded-full border border-line bg-saffron/20" aria-label="Account menu">
        {user.image ? (
          // eslint-disable-next-line @next/next/no-img-element -- small avatar from Google, no need for image optimisation
          <img src={user.image} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
        ) : (
          <span className="font-semibold">{initial}</span>
        )}
      </button>
      {open && (
        <div className="absolute right-0 z-10 mt-2 w-56 rounded-2xl border border-line bg-paper p-2 shadow-lg">
          <p className="truncate px-3 py-2 text-sm font-semibold">{user.name || "Signed in"}</p>
          {user.isAdmin && (
            <a href="/admin" className="block rounded-xl px-3 py-2 text-sm hover:bg-cream">🔐 Admin</a>
          )}
          <a href="mailto:ammagpttips@ammagpt.com?subject=AmmaGPT%20feedback" className="block rounded-xl px-3 py-2 text-sm hover:bg-cream">💡 Send feedback</a>
          <form action={signOutAction}>
            <button className="w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-cream">Sign out</button>
          </form>
        </div>
      )}
    </div>
  );
}
