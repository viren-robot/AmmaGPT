import { SignIn } from "@clerk/nextjs";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import AuthShell from "@/components/AuthShell";
import { authEnabled } from "@/lib/auth-config";

export default function Page() {
  if (!authEnabled) redirect("/?setup=1");
  return (
    <AuthShell>
      <Suspense>
        <SignIn />
      </Suspense>
    </AuthShell>
  );
}
