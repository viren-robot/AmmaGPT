import { auth, signIn } from "@/auth";
import { createHandoff, validChallenge } from "@/lib/app-handoff";


const page = (body: string) =>
  new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AmmaGPT</title>
<style>body{font-family:system-ui,sans-serif;background:#fbf6ee;color:#2b211b;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center;padding:24px}
a.b{display:inline-block;margin-top:18px;background:#c4552d;color:#fff;padding:14px 22px;border-radius:999px;text-decoration:none;font-weight:600}</style></head><body><div>${body}</div></body></html>`,
    { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer" } },
  );

/** Opened by the Android app in Chrome: Google sign-in, then back to the app with a one-time code. */
export async function GET(req: Request) {
  const challenge = new URL(req.url).searchParams.get("challenge");
  if (!validChallenge(challenge)) return page("<h2>Please open this from the AmmaGPT app.</h2>");
  const session = await auth();
  if (!session?.user?.id) await signIn("google", { redirectTo: `/app-login?challenge=${challenge}` });
  const u = session!.user!;
  const code = await createHandoff({ uid: u.id!, name: u.name ?? null, email: u.email ?? null, image: u.image ?? null }, challenge);
  if (!code) return page("<h2>Sign-in isn't available right now.</h2><p>Please try again in a minute.</p>");
  const intent = `intent://auth?code=${code}#Intent;scheme=ammagpt;package=com.ammagpt.app;end`;
  return page(
    `<h2>Signed in ✓</h2><p>Returning you to the AmmaGPT app…</p><a class="b" href="${intent}">Open AmmaGPT</a>
<script>location.replace(${JSON.stringify(intent)})</script>`,
  );
}
