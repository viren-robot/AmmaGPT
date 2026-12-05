import { redirect } from "next/navigation";
import LearnApp from "@/components/LearnApp";
import { authEnabled } from "@/lib/auth-config";

export default function LearnPage() {
  if (!authEnabled) redirect("/?setup=1");
  return <LearnApp />;
}
