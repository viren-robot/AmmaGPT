import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse, type NextRequest } from "next/server";
import { authEnabled } from "@/lib/auth-config";

// The homepage is public. Every app page needs a signed-in learner.
// API routes check auth() themselves so they can answer with a JSON 401.
const isPublic = createRouteMatcher(["/", "/sign-in(.*)", "/sign-up(.*)", "/api(.*)"]);

const withClerk = clerkMiddleware(async (auth, req) => {
  if (!isPublic(req)) await auth.protect();
});

// Until sign-in is configured, keep the site up: app pages send visitors to the homepage.
const isAlwaysOpen = createRouteMatcher(["/", "/api(.*)"]);
function withoutClerk(req: NextRequest) {
  if (isAlwaysOpen(req)) return NextResponse.next();
  return NextResponse.redirect(new URL("/?setup=1", req.url));
}

export default authEnabled ? withClerk : withoutClerk;

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
