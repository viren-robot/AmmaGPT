import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { auth } from "@/auth";
import LearnApp from "@/components/LearnApp";
import { authEnabled } from "@/lib/auth-config";
import { isAdminEmail } from "@/lib/admin";
import { mergeOldAccounts } from "@/lib/accounts";
import { applyReferral, getAccess, linkPhone } from "@/lib/billing";

async function SignedInApp() {
  if (!authEnabled) redirect("/?setup=1");
  await connection(); // per-request: reading the session cookie
  const session = await auth();
  const u = session?.user;
  if (!u?.id) redirect("/sign-in?callbackUrl=/learn");
  await mergeOldAccounts(u.id, u.email).catch((e) => console.error("accounts: merge failed", e));
  const refCode = (await cookies()).get("amma_ref")?.value;
  if (refCode) await applyReferral(u.id, u.email, refCode).catch((e) => console.error("referral: apply failed", e));
  if (u.id.startsWith("p-")) await linkPhone(u.id, null, u.id.slice(2)).catch((e) => console.error("phone: remember failed", e));
  const access = await getAccess(u.id, u.email);
  return <LearnApp user={{ id: u.id, name: u.name ?? "", email: u.email ?? null, image: u.image ?? null, isAdmin: isAdminEmail(u.email) }} access={access} />;
}

export default function LearnPage() {
  return (
    <Suspense>
      <SignedInApp />
    </Suspense>
  );
}
