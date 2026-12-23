import { NextRequest } from "next/server";
import { getEnv } from "@/lib/env";

export function getAppUrl(req?: NextRequest): string {
  const configured = getEnv().APP_URL.trim().replace(/\/$/, "");
  if (configured) return configured;

  if (req) {
    return req.nextUrl.origin;
  }

  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return "http://localhost:3000";
}
