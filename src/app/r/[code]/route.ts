import { NextResponse } from "next/server";

/** Referral link (ammagpt.com/r/CODE): remembers the friend's code for 30 days, then shows the homepage. */
export async function GET(req: Request, ctx: { params: Promise<{ code: string }> }) {
  const code = (await ctx.params).code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
  const res = NextResponse.redirect(new URL("/?invited=1", req.url));
  if (code.length === 6)
    res.cookies.set("amma_ref", code, { maxAge: 30 * 24 * 60 * 60, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
  return res;
}
