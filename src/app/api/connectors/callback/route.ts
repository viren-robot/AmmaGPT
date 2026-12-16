import { NextResponse } from "next/server";
import { finishConnect } from "@/lib/connector-auth";
import { requireUser } from "@/lib/session";

/** The connector's sign-in page sends the learner back here; finish signing in, then return to the app. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const back = new URL("/learn", url.origin);
  back.searchParams.set("tab", "connectors");
  const u = await requireUser();
  if ("error" in u) return NextResponse.redirect(new URL("/sign-in?callbackUrl=/learn", url.origin));
  try {
    back.searchParams.set("connected", await finishConnect(u.uid, url.searchParams));
  } catch (e) {
    console.error("connectors: callback failed", e);
    back.searchParams.set("connector_error", e instanceof Error ? e.message.slice(0, 160) : "Sign-in didn't finish.");
  }
  return NextResponse.redirect(back);
}
