import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().default(""),
  DIRECT_URL: z.string().default(""),
  REDIS_URL: z.string().default(""),
  SESSION_SECRET: z
    .string()
    .default("dev-only-insecure-session-secret-change-in-production"),
  APP_URL: z.string().default(""),
  GOOGLE_CLIENT_ID: z.string().default(""),
  GOOGLE_CLIENT_SECRET: z.string().default(""),
  AI_PROVIDER: z.enum(["openai", "gemini", "anthropic", "mock"]).default("openai"),
  AI_API_KEY: z.string().default(""),
  AI_BASE_URL: z.string().default("https://api.openai.com/v1"),
  AI_MODEL: z.string().default("gpt-4o-mini"),
  AI_EMBEDDING_MODEL: z.string().default("text-embedding-3-small"),
  AI_OCR_MODEL: z.string().default("gpt-4o-mini"),
  PDF_SERVICE_URL: z
    .string()
    .default(
      process.env.VERCEL
        ? "https://tamil-medium-12-commerce-2vtw.vercel.app"
        : "http://localhost:8000"
    ),
  S3_ENDPOINT: z.string().default(""),
  S3_REGION: z.string().default("us-east-1"),
  S3_BUCKET: z.string().default("ai-study-companion-private"),
  S3_ACCESS_KEY_ID: z.string().default(""),
  S3_SECRET_ACCESS_KEY: z.string().default(""),
  S3_FORCE_PATH_STYLE: z.string().default("true"),
  MAX_PDF_SIZE_MB: z.coerce.number().int().positive().default(25),
  MAX_PDF_PAGES: z.coerce.number().int().positive().default(250),
  DAILY_UPLOAD_LIMIT: z.coerce.number().int().positive().default(20),
  DAILY_AI_GENERATION_LIMIT: z.coerce.number().int().positive().default(100),
});

export type AppEnv = z.infer<typeof envSchema>;

let cachedEnv: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (!cachedEnv) {
    cachedEnv = envSchema.parse(process.env);
  }
  return cachedEnv;
}
