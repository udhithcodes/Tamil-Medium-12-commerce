# AI Study Companion

An AI-powered bilingual (Tamil & English) educational platform where students upload their own textbooks and notes to generate 1, 2, 3 & 5-mark exam questions, take server-timed unit examinations, follow personalized study plans, and track real-time performance analytics.

Initially seeded for **Tamil Nadu State Board Class 12** (Tamil, English, Commerce, Accountancy, History, Mathematics) in both **English** and **Tamil** mediums, and architected to support any board, standard, college course, or competitive exam.

## Repository Structure

The repository is divided into two clear sections:

```text
├── frontend/                   # Next.js 15 App Router web app & tests
│   ├── src/app/                # Pages & API route handlers
│   ├── src/components/         # Design system & reusable UI components
│   ├── src/lib/                # Auth, AI, RAG, Bamini decoder, PDF pipeline, scoring, analytics
│   ├── src/middleware.ts       # Security headers
│   ├── tests/                  # Vitest unit & Playwright E2E tests
│   └── Dockerfile
├── backend/                    # Backend services, database & background worker
│   ├── main.py                 # FastAPI PDF & OCR microservice (PyMuPDF + Tesseract tam+eng)
│   ├── requirements.txt
│   ├── Dockerfile
│   ├── prisma/                 # PostgreSQL + pgvector schema, migrations & seed script
│   │   ├── schema.prisma
│   │   ├── migrations/
│   │   └── seed.ts
│   └── worker/                 # BullMQ + Redis background job worker
│       └── index.ts
├── docker-compose.yml          # Runs frontend, backend, worker, redis, minio
├── package.json                # Root scripts (dev:frontend, dev:backend, worker, db:*, test)
├── .env.example
└── .gitignore
```

## Architecture

- **Frontend (`frontend/`)**: Next.js 15 (App Router), TypeScript (`strict: true`), Tailwind CSS v4, Lucide Icons, `Noto Sans Tamil` + `Plus Jakarta Sans`, with its own `package.json`, `package-lock.json`, and `node_modules/`.
- **Backend (`backend/`)**:
  - **FastAPI PDF & OCR Service**: PyMuPDF + Tesseract OCR (`tam+eng`) on port `8000`.
  - **Database**: Supabase / Vercel PostgreSQL + `pgvector` + Prisma ORM (`backend/prisma/schema.prisma`, pooled `DATABASE_URL` + `DIRECT_URL`).
  - **Background Worker**: BullMQ + Redis (`backend/worker/index.ts`).
- **Authentication & Privacy**: Argon2id password hashing, HTTP-only JWT sessions, Google OAuth2 flow, under-18 verifiable parental consent gate, audit logging, and permanent account deletion.
- **Tamil Support**: Deterministic legacy **Bamini → Unicode Tamil** decoding (`frontend/src/lib/documents/tamil-font.ts`) plus Unicode Tamil chapter boundary detection and printable PDF export.
- **AI Layer**: Provider-independent adapter supporting Google Gemini, OpenAI-compatible, Anthropic, and `mock` (for tests), with Zod schema validation and prompt-injection protection.

## Environment Variables

Copy `.env.example` to `.env` (symlinked into `frontend/.env` for Next.js) and configure:

- `DATABASE_URL`: Supabase/Vercel pooled PostgreSQL URL (port `6543`, `?sslmode=require&pgbouncer=true`).
- `DIRECT_URL`: Supabase/Vercel direct/session pooler URL (port `5432`, `?sslmode=require`) for Prisma migrations.
- `REDIS_URL`: Redis connection string for BullMQ.
- `SESSION_SECRET`: 64-char random hex secret (`openssl rand -hex 32`).
- `APP_URL`: Public URL of the app (e.g. `http://localhost:3000`).
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`: Optional Google OAuth credentials.
- `AI_PROVIDER`: `gemini` | `openai` | `anthropic` | `mock`.
- `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`, `AI_EMBEDDING_MODEL`, `AI_OCR_MODEL`: Provider configuration.
- `PDF_SERVICE_URL`: URL of the FastAPI PDF/OCR service (`http://127.0.0.1:8000`).
- `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`: Optional S3/MinIO credentials (leave `S3_ENDPOINT` empty to use private local storage in `storage/private`).

## Running Locally

```bash
cd frontend
npm install
docker compose -f ../docker-compose.yml up -d redis minio
npm run db:generate
npm run db:deploy
npm run db:seed

# Start all three services:
npm run dev           # http://localhost:3000
npm run dev:backend   # http://127.0.0.1:8000
npm run worker        # BullMQ background worker
```

## Full Stack via Docker Compose

```bash
cp .env.example .env
docker compose up --build -d
docker compose exec frontend npm run db:deploy
docker compose exec frontend npm run db:seed
```

## Verification & Tests

- TypeScript check: `npm run typecheck`
- ESLint: `npm run lint`
- Unit tests (Vitest): `npm test`
- E2E tests (Playwright): `npm run test:e2e`
