# AI Study Companion

An AI-powered bilingual (Tamil & English) educational platform where students upload their own textbooks and notes to generate 1, 2, 3 & 5-mark exam questions, take server-timed unit examinations, follow personalized study plans, and track real-time performance analytics.

Initially seeded for **Tamil Nadu State Board Class 12** (Tamil, English, Commerce, Accountancy, History, Mathematics) in both **English** and **Tamil** mediums, and architected to support any board, standard, college course, or competitive exam.

## Architecture

- **Frontend & API**: Next.js 15 (App Router), TypeScript (`strict: true`), Tailwind CSS v4, Lucide Icons, `Noto Sans Tamil` + `Plus Jakarta Sans`.
- **Database**: PostgreSQL + `pgvector` + Prisma ORM (`prisma/schema.prisma`).
- **Authentication & Privacy**: Argon2id (`@node-rs/argon2`) password hashing, HTTP-only signed JWT sessions (`jose`), Google OAuth2 flow, under-18 verifiable parental consent gate, audit logging, and permanent account/data deletion.
- **Background Jobs**: BullMQ + Redis (`worker/index.ts`) with in-process fallback when Redis is unavailable locally.
- **Document Processing & OCR**: Node `pdf-parse` + optional FastAPI PyMuPDF/Tesseract OCR microservice (`backend/main.py`), scanned-page detection, legacy Tamil font detection (Bamini/TSCII), semantic chunking with page citations, and `pgvector` embeddings.
- **Storage**: Private S3-compatible storage (MinIO/AWS S3/R2) with short-lived presigned URLs, plus private local filesystem fallback (`./storage/private`).
- **AI Layer**: Provider-independent adapter (`src/lib/ai/provider.ts`) supporting OpenAI-compatible, Google Gemini, Anthropic, and `mock` (for tests). All AI outputs are validated with Zod schemas and document text is wrapped as untrusted data to defend against prompt injection.

## Environment Variables

Copy `.env.example` to `.env` and configure:

- `DATABASE_URL`: PostgreSQL connection string (with `pgvector` enabled).
- `REDIS_URL`: Redis connection string for BullMQ.
- `SESSION_SECRET`: 64-char random hex secret (`openssl rand -hex 32`).
- `APP_URL`: Public URL of the app (e.g. `http://localhost:3000`).
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`: Optional Google OAuth credentials.
- `AI_PROVIDER`: `openai` | `gemini` | `anthropic` | `mock`.
- `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`, `AI_EMBEDDING_MODEL`, `AI_OCR_MODEL`: Provider configuration.
- `PDF_SERVICE_URL`: URL of the Python PyMuPDF/OCR service (`http://localhost:8000`).
- `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`: Optional S3/MinIO credentials (leave `S3_ENDPOINT` empty to use private local storage).

## Running Locally

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start PostgreSQL (with `pgvector`) and Redis, or start the full stack with Docker Compose:
   ```bash
   docker compose up -d postgres redis minio pdf-service
   ```
3. Run Prisma migrations and seed TN Class 12 curriculum:
   ```bash
   npx prisma migrate dev
   npm run db:seed
   ```
4. Start the Next.js app and BullMQ worker:
   ```bash
   npm run dev
   npm run worker
   ```

## Running Full Stack via Docker Compose

```bash
cp .env.example .env
# Edit .env with your SESSION_SECRET and AI_API_KEY
docker compose up --build -d
docker compose exec web npx prisma migrate deploy
docker compose exec web npm run db:seed
```

## Verification & Tests

- TypeScript check: `npm run typecheck`
- ESLint: `npm run lint`
- Unit & integration tests (Vitest): `npm test`
- End-to-end tests (Playwright): `npm run test:e2e`
