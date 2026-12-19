"use client";
import { useEffect, useRef, useState } from "react";
import { signOutAction } from "@/app/actions";
import type { SessionUser } from "./LearnApp";

/** The account button: a round avatar, or (in the sidebar) a full-width row that opens upwards. */
export default function UserMenu({ user, sidebar, subtitle, onSettings }: { user: SessionUser; sidebar?: boolean; subtitle?: string; onSettings?: () => void }) {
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
  const avatar = (
    <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full border border-line bg-saffron/20">
      {user.image ? (
        // eslint-disable-next-line @next/next/no-img-element -- small avatar from Google, no need for image optimisation
        <img src={user.image} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
      ) : (
        <span className="font-semibold">{initial}</span>
      )}
    </span>
  );
  return (
    <div ref={ref} className={`relative ${sidebar ? "w-full" : "shrink-0"}`}>
      {sidebar ? (
        <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-line/50" aria-label="Account menu">
          {avatar}
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">{user.name || "Signed in"}</span>
            {subtitle && <span className="block truncate text-xs text-muted">{subtitle}</span>}
          </span>
        </button>
      ) : (
        <button onClick={() => setOpen((o) => !o)} className="block" aria-label="Account menu">
          {avatar}
        </button>
      )}
      {open && (
        <div className={`absolute z-50 w-56 rounded-2xl border border-line bg-paper p-2 shadow-lg ${sidebar ? "bottom-full left-0 mb-2" : "right-0 mt-2"}`}>
          <p className="truncate px-3 py-2 text-sm font-semibold">{user.name || "Signed in"}</p>
          {onSettings && (
            <button onClick={() => (setOpen(false), onSettings())} className="block w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-cream">⚙️ Settings</button>
          )}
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
