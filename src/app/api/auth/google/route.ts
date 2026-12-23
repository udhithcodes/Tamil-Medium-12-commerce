import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { getEnv } from "@/lib/env";

export async function GET(req: NextRequest) {
  const env = getEnv();
  const from = req.nextUrl.searchParams.get("from") === "register" ? "/register" : "/login";

  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    return NextResponse.redirect(`${env.APP_URL}${from}?error=google_not_configured`);
  }

  const state = crypto.randomBytes(16).toString("hex");
  const redirectUri = `${env.APP_URL}/api/auth/google/callback`;
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    access_type: "offline",
    prompt: "select_account",
  });

  const res = NextResponse.redirect(
    `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
  );
  res.cookies.set("asc_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  return res;
}
