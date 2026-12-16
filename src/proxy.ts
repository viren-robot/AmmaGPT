import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/auth";
import { authEnabled } from "@/lib/auth-config";

// The app (/learn) needs a signed-in learner. The homepage and API routes are handled elsewhere:
// API routes check the session themselves so they can answer with a JSON 401.
const withAuth = auth((req) => {
  if (!req.auth) {
    const url = new URL("/sign-in", req.url);
    url.searchParams.set("callbackUrl", req.nextUrl.pathname + req.nextUrl.search);
    return NextResponse.redirect(url);
  }
});

// Until Google sign-in is configured, keep the site up and send visitors to the homepage.
function withoutAuth(req: NextRequest) {
  return NextResponse.redirect(new URL("/?setup=1", req.url));
}

export default authEnabled ? withAuth : withoutAuth;

export const config = { matcher: ["/learn/:path*"] };
