import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, SESSION_TTL, STATE_COOKIE, allowedIds, cookieOptions, createSessionValue } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const expected = request.cookies.get(STATE_COOKIE)?.value;
  const fail = (reason: string) => {
    const res = NextResponse.redirect(new URL(`/admin?error=${reason}`, request.url));
    res.cookies.delete(STATE_COOKIE);
    return res;
  };

  if (!code || !state || !expected || state !== expected) return fail("state");

  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: process.env.GITHUB_CLIENT_ID,
      client_secret: process.env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: new URL("/api/auth/callback", request.url).toString(),
    }),
  });
  const { access_token } = await tokenRes.json();
  if (!access_token) return fail("github");

  const userRes = await fetch("https://api.github.com/user", {
    headers: { Authorization: `Bearer ${access_token}`, Accept: "application/vnd.github+json" },
  });
  const user = await userRes.json();
  if (!user?.id || !allowedIds().includes(String(user.id))) return fail("denied");

  const res = NextResponse.redirect(new URL("/admin", request.url));
  res.cookies.delete(STATE_COOKIE);
  res.cookies.set(SESSION_COOKIE, createSessionValue(String(user.id)), cookieOptions(SESSION_TTL));
  return res;
}
