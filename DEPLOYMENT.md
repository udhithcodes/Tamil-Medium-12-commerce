# Deployment Guide — AI Study Companion (Class 12 Commerce)

This project is pre-configured for **Vercel (Frontend + API Routes)** + **Supabase PostgreSQL (`pgvector`)**.

## 1. Deploy Frontend & API on Vercel

1. Push the repository to GitHub.
2. In **Vercel → Add New Project**, import this repository.
3. Set **Root Directory** to `frontend`.
4. Leave Framework Preset as **Next.js** (reads `frontend/vercel.json`, pinned to `bom1` Mumbai to match Supabase `ap-south-1`).
5. Add these **Environment Variables** in Vercel (see `frontend/.env.example`):
   - `DATABASE_URL` — Supabase pooled connection string (port `6543`, `?sslmode=require&pgbouncer=true`)
   - `DIRECT_URL` — Supabase session/direct connection string (port `5432`, `?sslmode=require`)
   - `SESSION_SECRET` — generate with `openssl rand -hex 32`
   - `AI_PROVIDER` = `gemini`
   - `AI_API_KEY` — your Gemini API key
   - `AI_MODEL` = `gemini-3.5-flash-lite`
   - `AI_OCR_MODEL` = `gemini-3.5-flash-lite`
   - *(Optional)* `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET` (add redirect URI `https://<your-domain>/api/auth/google/callback` in Google Cloud Console)
   - *(Optional, recommended for persistent PDFs)* `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` (Cloudflare R2, Supabase S3, or AWS S3)
6. Click **Deploy**.
7. After deploy completes, verify live database connectivity at:
   ```
   https://<your-domain>/api/health
   ```

## 2. Database Schema & Seed (Already Applied on Supabase)

When updating `backend/prisma/schema.prisma` in the future:
```bash
cd frontend
npm run db:sync-schema
npm run db:deploy
npm run db:seed
```

## 3. Optional: Deploy FastAPI PDF/OCR Service (`backend/`)

The app extracts digital and Bamini-encoded Tamil PDFs directly inside Next.js (`pdf-parse` + `convertBaminiToUnicode`). If you also want Tesseract OCR for scanned image PDFs:

- Deploy `backend/Dockerfile` to Render, Railway, or Fly.io.
- Set `PDF_SERVICE_URL=https://<your-ocr-service-url>` in Vercel Environment Variables.

## 4. Production Notes

- On Vercel without `REDIS_URL`, PDF uploads automatically run in-process (and are awaited so serverless execution finishes cleanly, with `maxDuration: 60` configured in `frontend/vercel.json`).
- Without `S3_ENDPOINT`, Vercel writes temporary PDFs to `/tmp/asc-private` (ephemeral across cold starts). For long-term PDF preview/download persistence in production, configure S3/Cloudflare R2 credentials.
- If you ever shared your Supabase password in chat/logs, rotate it in **Supabase → Project Settings → Database** and update `DATABASE_URL` / `DIRECT_URL` in Vercel.
