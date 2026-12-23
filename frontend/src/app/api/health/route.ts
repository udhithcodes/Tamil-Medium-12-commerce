import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET() {
  const env = getEnv();
  let dbStatus: "ok" | "error" = "error";
  let dbLatencyMs = 0;

  try {
    const start = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    dbLatencyMs = Date.now() - start;
    dbStatus = "ok";
  } catch {
    dbStatus = "error";
  }

  const pdfBaseUrl = env.PDF_SERVICE_URL.trim().replace(/\/$/, "");
  let pdfServiceStatus: "ok" | "error" | "unconfigured" = "unconfigured";
  let pdfServiceLatencyMs = 0;

  if (pdfBaseUrl) {
    try {
      const start = Date.now();
      const res = await fetch(`${pdfBaseUrl}/health`, {
        signal: AbortSignal.timeout(4000),
      });
      pdfServiceLatencyMs = Date.now() - start;
      pdfServiceStatus = res.ok ? "ok" : "error";
    } catch {
      pdfServiceStatus = "error";
    }
  }

  return NextResponse.json(
    {
      status: dbStatus === "ok" ? "ok" : "degraded",
      database: { status: dbStatus, latencyMs: dbLatencyMs },
      pdfService: {
        status: pdfServiceStatus,
        url: pdfBaseUrl || null,
        latencyMs: pdfServiceLatencyMs,
      },
      features: {
        aiProvider: env.AI_PROVIDER,
        aiModel: env.AI_MODEL,
        aiConfigured: Boolean(env.AI_API_KEY),
        googleOAuthConfigured: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
        s3Configured: Boolean(env.S3_ENDPOINT && env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY),
        redisConfigured: Boolean(
          env.REDIS_URL && !(process.env.VERCEL && /localhost|127\.0\.0\.1/.test(env.REDIS_URL))
        ),
      },
      ts: new Date().toISOString(),
    },
    { status: dbStatus === "ok" ? 200 : 503 }
  );
}
