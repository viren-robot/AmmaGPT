import { auth } from "@/auth";
import { authEnabled } from "@/lib/auth-config";

/** The signed-in user's id for API routes, or an error response. */
export async function requireUser(): Promise<{ uid: string; email: string | null } | { error: Response }> {
  if (!authEnabled) return { error: Response.json({ error: "Sign-in is not set up yet" }, { status: 503 }) };
  const session = await auth();
  const uid = session?.user?.id;
  if (!uid) return { error: Response.json({ error: "Please sign in" }, { status: 401 }) };
  return { uid, email: session?.user?.email ?? null };
}
