import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { getAppUrl } from "@/lib/url";
import { attachSessionCookie, signSessionToken } from "@/lib/auth/session";
import { recordAuditLog } from "@/lib/audit";

export async function GET(req: NextRequest) {
  const env = getEnv();
  const appUrl = getAppUrl(req);
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    return NextResponse.redirect(`${appUrl}/login?error=google_not_configured`);
  }

  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const expectedState = req.cookies.get("asc_oauth_state")?.value;

  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(`${appUrl}/login?error=oauth_state_mismatch`);
  }

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: `${appUrl}/api/auth/google/callback`,
      grant_type: "authorization_code",
    }),
  });

  if (!tokenRes.ok) {
    return NextResponse.redirect(`${appUrl}/login?error=oauth_token_failed`);
  }

  const tokens = (await tokenRes.json()) as { access_token?: string };
  if (!tokens.access_token) {
    return NextResponse.redirect(`${appUrl}/login?error=oauth_no_token`);
  }

  const userInfoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  if (!userInfoRes.ok) {
    return NextResponse.redirect(`${appUrl}/login?error=oauth_userinfo_failed`);
  }

  const profile = (await userInfoRes.json()) as {
    sub: string;
    email: string;
    name?: string;
    picture?: string;
  };

  let user = await prisma.user.findFirst({
    where: {
      OR: [{ googleId: profile.sub }, { email: profile.email.toLowerCase() }],
      deletedAt: null,
    },
  });

  if (!user) {
    user = await prisma.user.create({
      data: {
        email: profile.email.toLowerCase(),
        name: profile.name ?? profile.email.split("@")[0] ?? "Student",
        googleId: profile.sub,
        avatarUrl: profile.picture ?? null,
        emailVerified: new Date(),
      },
    });
  } else if (!user.googleId) {
    user = await prisma.user.update({
      where: { id: user.id },
      data: { googleId: profile.sub, avatarUrl: profile.picture ?? user.avatarUrl },
    });
  }

  await recordAuditLog({
    userId: user.id,
    action: "USER_GOOGLE_LOGIN",
    resource: "User",
    resourceId: user.id,
  });

  const sessionToken = await signSessionToken({
    sub: user.id,
    email: user.email,
    role: user.role,
  });

  const profileRecord = await prisma.studentProfile.findUnique({
    where: { userId: user.id },
    select: { onboardingCompleted: true },
  });

  const destination = profileRecord?.onboardingCompleted ? "/dashboard" : "/onboarding";
  const res = NextResponse.redirect(`${appUrl}${destination}`);
  attachSessionCookie(res, sessionToken);
  res.cookies.delete("asc_oauth_state");
  return res;
}
