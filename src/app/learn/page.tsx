import { redirect } from "next/navigation";
import { Suspense } from "react";
import { auth } from "@/auth";
import LearnApp from "@/components/LearnApp";
import { authEnabled } from "@/lib/auth-config";

async function SignedInApp() {
  if (!authEnabled) redirect("/?setup=1");
  const session = await auth();
  const u = session?.user;
  if (!u?.id) redirect("/sign-in?callbackUrl=/learn");
  return <LearnApp user={{ id: u.id, name: u.name ?? "", image: u.image ?? null }} />;
}

export default function LearnPage() {
  return (
    <Suspense>
      <SignedInApp />
    </Suspense>
  );
}
