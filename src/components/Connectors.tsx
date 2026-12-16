"use client";
import { useEffect, useState } from "react";
import type { ConnectorStatus } from "@/lib/connector-auth";

/** The connector library: apps a learner can connect so Amma can use them, each with its own sign-in. */
export default function Connectors() {
  const [list, setList] = useState<ConnectorStatus[] | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  // Coming back from a connector's sign-in page: /learn?tab=connectors&connected=<id> or &connector_error=...
  const [notice] = useState(() => {
    if (typeof window === "undefined") return null;
    const q = new URLSearchParams(window.location.search);
    const ok = q.get("connected");
    const bad = q.get("connector_error");
    if (ok || bad) window.history.replaceState(null, "", "/learn");
    return ok ? { ok: true, text: ok } : bad ? { ok: false, text: bad } : null;
  });

  useEffect(() => {
    fetch("/api/connectors", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Couldn't load connectors."))))
      .then((d) => setList(d.connectors))
      .catch((e: Error) => setErr(e.message));
  }, []);

  const call = async (id: string, url: string, init: RequestInit) => {
    setBusy(id);
    setErr("");
    try {
      const r = await fetch(url, { ...init, headers: { "content-type": "application/json" } });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Something went wrong.");
      if (d.url) return void window.location.assign(d.url); // off to the app's sign-in page
      if (d.connectors) setList(d.connectors);
      else if (d.connected) setList((l) => l?.map((c) => (c.id === id ? { ...c, connected: true, enabled: true, needsReconnect: false } : c)) ?? l);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong.");
    }
    setBusy(null);
  };

  const nameOf = (id: string) => list?.find((c) => c.id === id)?.name ?? id;

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-6 sm:px-5 sm:py-8">
      <div>
        <h2 className="font-serif text-2xl font-semibold">🔌 Connectors</h2>
        <p className="mt-1 text-sm text-muted">
          Connect apps so Amma can use them while helping you, for example to read your study files. You sign in to each app yourself, and you can switch it off or disconnect anytime.
        </p>
      </div>

      {notice && (
        <p className={`rounded-2xl px-4 py-3 text-sm font-semibold ${notice.ok ? "bg-leaf/10 text-leaf" : "bg-red-50 text-red-700"}`} role="status">
          {notice.ok ? `✓ ${nameOf(notice.text)} is connected. Amma can use it now.` : notice.text}
        </p>
      )}
      {err && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{err}</p>}

      {list === null && !err && <p className="text-sm text-muted">Loading…</p>}
      {list?.length === 0 && (
        <div className="rounded-3xl border border-dashed border-line bg-paper p-8 text-center">
          <p className="text-3xl">🔌</p>
          <p className="mt-2 font-semibold">No connectors yet</p>
          <p className="mt-1 text-sm text-muted">New apps will appear here as they are added to AmmaGPT.</p>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {list?.map((c) => (
          <div key={c.id} className={`rounded-3xl border bg-paper p-5 ${c.enabled ? "border-leaf/50" : "border-line"}`}>
            <div className="flex items-start gap-3">
              <span className="text-3xl">{c.icon}</span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{c.name}</p>
                <p className="text-sm text-muted">{c.description}</p>
              </div>
              {c.connected && (
                <button
                  role="switch"
                  aria-checked={c.enabled}
                  aria-label={`${c.enabled ? "Switch off" : "Switch on"} ${c.name}`}
                  disabled={busy === c.id}
                  onClick={() => call(c.id, `/api/connectors/${c.id}`, { method: "PATCH", body: JSON.stringify({ enabled: !c.enabled }) })}
                  className={`relative h-7 w-12 shrink-0 rounded-full transition ${c.enabled ? "bg-leaf" : "bg-line"}`}
                >
                  <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${c.enabled ? "left-6" : "left-1"}`} />
                </button>
              )}
            </div>
            {c.needsReconnect && <p className="mt-3 text-sm font-semibold text-terracotta">Sign-in expired. Connect again to keep using it.</p>}
            <div className="mt-4 flex gap-2">
              {!c.connected || c.needsReconnect ? (
                <button
                  disabled={busy === c.id}
                  onClick={() => call(c.id, `/api/connectors/${c.id}/connect`, { method: "POST" })}
                  className="flex-1 rounded-xl bg-terracotta py-2.5 text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-60"
                >
                  {busy === c.id ? "Opening sign-in…" : c.needsReconnect ? "Connect again" : "Connect"}
                </button>
              ) : (
                <span className="flex-1 py-2.5 text-sm font-semibold text-leaf">{c.enabled ? "✓ Connected · Amma can use it" : "Connected · switched off"}</span>
              )}
              {c.connected && (
                <button
                  disabled={busy === c.id}
                  onClick={() => confirm(`Disconnect ${c.name}? Amma will stop using it.`) && call(c.id, `/api/connectors/${c.id}`, { method: "DELETE" })}
                  className="rounded-xl border border-line px-4 py-2.5 text-sm font-semibold active:scale-[0.98]"
                >
                  Disconnect
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
