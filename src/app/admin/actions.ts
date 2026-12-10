"use server";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { hasAdminCookie, isAdminEmail, lockAdmin, unlockAdmin } from "@/lib/admin";
import { grantDays, revokeGrant } from "@/lib/billing";

async function signedIn() {
  const u = (await auth())?.user;
  if (!u?.id) redirect("/sign-in?callbackUrl=/admin");
  return u as { id: string; email?: string | null };
}

/** Every admin action re-checks the email list and the passcode cookie. */
async function requireAdmin() {
  const u = await signedIn();
  if (!isAdminEmail(u.email) || !(await hasAdminCookie(u.id))) redirect("/admin");
  return u;
}

export async function unlockAction(formData: FormData) {
  const u = await signedIn();
  const result = await unlockAdmin(u.id, u.email, String(formData.get("passcode") ?? "").slice(0, 200));
  redirect(result === "ok" ? "/admin" : `/admin?e=${result}`);
}

export async function lockAction() {
  await lockAdmin();
  redirect("/");
}

const uidOf = (f: FormData) => String(f.get("uid") ?? "").slice(0, 100);

export async function grantAction(formData: FormData) {
  await requireAdmin();
  const uid = uidOf(formData);
  const days = Math.round(Number(formData.get("days")));
  if (!uid || !Number.isFinite(days) || days < 1 || days > 400) redirect("/admin?e=days");
  await grantDays(uid, days);
  redirect(`/admin?ok=granted`);
}

export async function revokeAction(formData: FormData) {
  await requireAdmin();
  const uid = uidOf(formData);
  if (uid) await revokeGrant(uid);
  redirect(`/admin?ok=revoked`);
}
