import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { STATE_COOKIE, cookieOptions } from "@/lib/auth";

export async function GET(request: Request) {
  const clientId = process.env.GITHUB_CLIENT_ID;
  if (!clientId) return new Response("GITHUB_CLIENT_ID is not set", { status: 500 });

  const state = randomBytes(16).toString("hex");
  const redirectUri = new URL("/api/auth/callback", request.url).toString();
  const url = new URL("https://github.com/login/oauth/authorize");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("state", state);
  url.searchParams.set("allow_signup", "false");
  // No scopes: we only need to know who the user is.

  const res = NextResponse.redirect(url);
  res.cookies.set(STATE_COOKIE, state, cookieOptions(600));
  return res;
}
