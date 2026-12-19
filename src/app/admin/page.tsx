import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { auth } from "@/auth";
import Logo from "@/components/Logo";
import { hasAdminCookie, isAdminEmail } from "@/lib/admin";
import { getAiHealth } from "@/lib/ai-health";
import { LIMITS, PRICE, usageSummary, type Period } from "@/lib/usage";
import { billingEnabled, emailsOf, listUsers, PLANS, type AdminUser } from "@/lib/billing";
import { grantAction, lockAction, revokeAction, unlockAction } from "./actions";

export const metadata: Metadata = { title: "Admin · AmmaGPT", robots: { index: false, follow: false } };

const MESSAGES: Record<string, string> = {
  wrong: "That passcode isn't right.",
  locked: "Too many wrong tries. Admin sign-in is locked for 15 minutes.",
  denied: "This account isn't an admin.",
  days: "Enter a number of days between 1 and 400.",
  granted: "Free access given.",
  revoked: "Free access removed.",
};

const date = (t: number | null) =>
  t ? new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";

function planLabel(u: AdminUser) {
  if (u.state === "trial") return "Free trial";
  if (u.state === "expired") return "Expired";
  if (u.plan === "granted") return "Free access (admin)";
  return u.plan ? `${PLANS[u.plan].label}${u.plan === "monthly" && u.status === "cancelled" ? " (cancelled)" : ""}` : "Active";
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh">
      <header className="border-b border-line bg-paper">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-5 py-4">
          <Link href="/" className="flex items-center gap-2">
            <Logo size={32} />
            <span className="font-serif text-xl font-semibold">AmmaGPT</span>
          </Link>
          <span className="rounded-full bg-terracotta px-2.5 py-0.5 text-xs font-bold text-white">ADMIN</span>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-8">{children}</main>
    </div>
  );
}

async function Admin({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  await connection();
  const u = (await auth())?.user;
  if (!u?.id) redirect("/sign-in?callbackUrl=/admin");
  if (!isAdminEmail(u.email)) notFound(); // non-admins see an ordinary "not found" page
  const sp = await searchParams;
  const e = typeof sp.e === "string" ? MESSAGES[sp.e] : undefined;
  const ok = typeof sp.ok === "string" ? MESSAGES[sp.ok] : undefined;

  if (!(await hasAdminCookie(u.id)))
    return (
      <Shell>
        <form action={unlockAction} className="mx-auto max-w-sm space-y-4 rounded-3xl border border-line bg-paper p-6">
          <h1 className="font-serif text-2xl font-semibold">Admin sign-in</h1>
          <p className="text-sm text-muted">Signed in as {u.email}. Enter the admin passcode to continue.</p>
          <input
            name="passcode"
            type="password"
            required
            autoFocus
            autoComplete="current-password"
            placeholder="Admin passcode"
            className="w-full rounded-xl border border-line bg-cream px-3.5 py-2.5 outline-none focus:border-saffron"
          />
          {e && <p className="text-sm text-terracotta">{e}</p>}
          <button className="w-full rounded-xl bg-terracotta py-2.5 font-semibold text-white">Unlock admin</button>
        </form>
      </Shell>
    );

  const [users, ai, usage] = await Promise.all([listUsers(), getAiHealth(), usageSummary()]);
  const topEmails = await emailsOf(usage.topUsers.map((t) => t.uid));
  const paying = users.filter((x) => x.state === "active" && x.plan && x.plan !== "granted").length;
  const rupees = (n: number) => `₹${n < 10 ? n.toFixed(2) : Math.round(n).toLocaleString("en-IN")}`;
  const maxDay = Math.max(0.01, ...usage.days.map((d) => d.inr));
  const when = (t: number | null) => (t ? new Date(t).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "");
  const count = (f: (x: AdminUser) => boolean) => users.filter(f).length;
  const stats = [
    { label: "People", value: users.length },
    { label: "On free trial", value: count((x) => x.state === "trial") },
    { label: "Monthly", value: count((x) => x.state === "active" && x.plan === "monthly") },
    { label: "6-month passes", value: count((x) => x.state === "active" && x.plan === "half") },
    { label: "1-year passes", value: count((x) => x.state === "active" && x.plan === "year") },
    { label: "Free access (admin)", value: count((x) => x.state === "active" && x.plan === "granted") },
    { label: "Expired", value: count((x) => x.state === "expired") },
  ];

  return (
    <Shell>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="font-serif text-3xl font-semibold">Dashboard</h1>
        <form action={lockAction} className="ml-auto">
          <button className="rounded-xl border border-line px-4 py-2 text-sm font-semibold hover:border-terracotta">Lock admin</button>
        </form>
      </div>
      {ai.outOfCredits && (
        <div className="mb-4 rounded-2xl border-2 border-terracotta bg-terracotta/10 p-4">
          <p className="font-semibold text-terracotta">⚠️ Your AI credits have run out. Amma can&apos;t answer learners right now.</p>
          <p className="mt-1 text-sm">
            Since {when(ai.firstFailAt)} · {ai.failCount} failed request{ai.failCount === 1 ? "" : "s"} · last at {when(ai.lastFailAt)}. Learners see
            &ldquo;Amma is taking a short break&rdquo;.
          </p>
          <p className="mt-2 text-sm">
            Add credits at{" "}
            <a href="https://console.anthropic.com/settings/billing" target="_blank" rel="noreferrer" className="font-semibold text-terracotta underline">
              console.anthropic.com → Billing
            </a>
            . This warning clears itself as soon as Amma answers someone again. Tip: turn on <b>auto-reload</b> there so this doesn&apos;t happen again.
          </p>
        </div>
      )}
      {!billingEnabled && <p className="mb-4 rounded-xl bg-saffron/15 p-3 text-sm">Payments or the database aren&apos;t configured, so there are no accounts to show.</p>}
      {(e || ok) && <p className={`mb-4 rounded-xl p-3 text-sm ${e ? "bg-terracotta/10 text-terracotta" : "bg-leaf/10 text-leaf"}`}>{e ?? ok}</p>}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl border border-line bg-paper p-4">
            <div className="font-serif text-3xl font-semibold">{s.value}</div>
            <div className="mt-1 text-xs text-muted">{s.label}</div>
          </div>
        ))}
      </div>

      <h2 className="mt-10 font-serif text-xl font-semibold">AI usage &amp; cost</h2>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {([["Today", usage.today], ["Last 7 days", usage.week], ["Last 30 days", usage.month]] as [string, Period][]).map(([label, p]) => (
          <div key={label} className="rounded-2xl border border-line bg-paper p-4">
            <div className="text-xs text-muted">{label}</div>
            <div className="font-serif text-3xl font-semibold">{rupees(p.inr)}</div>
            <div className="mt-1 text-xs text-muted">
              {p.requests.toLocaleString("en-IN")} AI requests · {Math.round((p.input + p.output) / 1000).toLocaleString("en-IN")}K tokens
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 rounded-2xl border border-line bg-paper p-4">
        <div className="mb-2 text-xs text-muted">Daily AI cost, last 14 days</div>
        <div className="flex h-24 items-end gap-1">
          {usage.days.map((d) => (
            <div key={d.date} className="flex flex-1 flex-col items-center gap-1" title={`${d.date}: ${rupees(d.inr)}`}>
              <div className="w-full rounded-t bg-saffron" style={{ height: `${Math.max(2, (d.inr / maxDay) * 80)}px` }} />
              <span className="text-[10px] text-muted">{d.date.slice(8)}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <div className="rounded-2xl border border-line bg-paper p-4 text-sm">
          <div className="mb-2 font-semibold">Heaviest users (last 30 days)</div>
          {usage.topUsers.length === 0 ? (
            <p className="text-muted">No AI usage recorded yet.</p>
          ) : (
            <ol className="space-y-1">
              {usage.topUsers.map((t) => (
                <li key={t.uid} className="flex justify-between gap-3">
                  <span className="truncate">{topEmails[t.uid] ?? `${t.uid.slice(0, 10)}…`}</span>
                  <span className="font-semibold">{rupees(t.inr)}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
        <div className="rounded-2xl border border-line bg-paper p-4 text-sm text-muted">
          <div className="mb-2 font-semibold text-ink">How this is worked out</div>
          <p>
            Estimated from the tokens each request used, at ${PRICE.input} / ${PRICE.output} per million input / output tokens (Claude Sonnet 5.5) and ₹
            {PRICE.inr} per dollar. Your Anthropic bill is the exact figure.
          </p>
          <p className="mt-2">
            Daily fair-use limits per learner: {LIMITS.chat} messages, {LIMITS.practice} quizzes/flashcards/practice sets, {LIMITS.mun} MUN drafts.
          </p>
          {paying > 0 && (
            <p className="mt-2">
              Last 30 days: about {rupees(usage.month.inr / paying)} of AI per paying learner (all usage ÷ {paying} paying).
            </p>
          )}
        </div>
      </div>

      <h2 className="mt-10 font-serif text-xl font-semibold">Accounts</h2>
      <div className="mt-3 overflow-x-auto rounded-2xl border border-line bg-paper">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line text-xs uppercase text-muted">
            <tr>
              <th className="p-3">Account</th>
              <th className="p-3">Status</th>
              <th className="p-3">Free trial ends</th>
              <th className="p-3">Paid until</th>
              <th className="p-3">Give free access</th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 && (
              <tr>
                <td colSpan={5} className="p-6 text-center text-muted">No accounts yet.</td>
              </tr>
            )}
            {users.map((x) => (
              <tr key={x.uid} className="border-b border-line last:border-0">
                <td className="p-3">
                  <div className="font-semibold">{x.email ?? "(email not recorded yet)"}</div>
                  <div className="text-xs text-muted">
                    {x.uid.startsWith("g-") ? "Google account" : x.uid.startsWith("e-") ? "Email sign-in" : `${x.uid.slice(0, 8)}…`}
                    {x.records > 1 && ` · ${x.records} old sign-ins combined`}
                  </div>
                </td>
                <td className="p-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${x.state === "active" ? "bg-leaf/15 text-leaf" : x.state === "trial" ? "bg-saffron/20" : "bg-line"}`}
                  >
                    {planLabel(x)}
                  </span>
                </td>
                <td className="p-3">{date(x.trialEndsAt)}</td>
                <td className="p-3">{date(x.state === "active" ? x.paidUntil : null)}</td>
                <td className="p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <form action={grantAction} className="flex items-center gap-1">
                      <input type="hidden" name="uid" value={x.uid} />
                      <input name="days" type="number" min={1} max={400} defaultValue={30} className="w-16 rounded-lg border border-line bg-cream px-2 py-1" />
                      <span className="text-xs text-muted">days</span>
                      <button className="rounded-lg bg-terracotta px-2.5 py-1 text-xs font-semibold text-white">Give</button>
                    </form>
                    {x.plan === "granted" && (
                      <form action={revokeAction}>
                        <input type="hidden" name="uid" value={x.uid} />
                        <button className="rounded-lg border border-line px-2.5 py-1 text-xs text-terracotta">Remove</button>
                      </form>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted">
        Emails appear once a person opens the app after this update. Giving free access adds days on top of any time they already have and
        never charges them. Refunds are made in the Razorpay dashboard.
      </p>
    </Shell>
  );
}

export default function AdminPage({ searchParams }: PageProps<"/admin">) {
  return (
    <Suspense>
      <Admin searchParams={searchParams} />
    </Suspense>
  );
}
