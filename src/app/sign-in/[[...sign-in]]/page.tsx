import { SignIn } from "@clerk/nextjs";
import { Suspense } from "react";
import AuthShell from "@/components/AuthShell";

export default function Page() {
  return (
    <AuthShell>
      <Suspense>
        <SignIn />
      </Suspense>
    </AuthShell>
  );
}
