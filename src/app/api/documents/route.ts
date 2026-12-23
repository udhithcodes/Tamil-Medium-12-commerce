import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { getSessionUser, isConsentBlocked } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/rate-limit";
import { isValidPdfSignature } from "@/lib/documents/pdf-pipeline";
import { putPrivateObject } from "@/lib/storage/private-storage";
import { enqueueDocumentProcessing } from "@/lib/queue/document-queue";
import { recordAuditLog } from "@/lib/audit";

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const page = Math.max(1, Number(req.nextUrl.searchParams.get("page") ?? 1));
  const limit = Math.min(50, Math.max(1, Number(req.nextUrl.searchParams.get("limit") ?? 20)));
  const subjectId = req.nextUrl.searchParams.get("subjectId");

  const where = {
    userId: user.id,
    deletedAt: null,
    ...(subjectId ? { subjectId } : {}),
  };

  const [documents, total] = await Promise.all([
    prisma.document.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        subject: { select: { id: true, name: true, nameTamil: true } },
        unit: { select: { id: true, title: true } },
        _count: { select: { chunks: true, chapters: true } },
      },
    }),
    prisma.document.count({ where }),
  ]);

  return NextResponse.json({
    documents,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (isConsentBlocked(user)) {
    return NextResponse.json(
      { error: "Parental consent must be verified before uploading documents." },
      { status: 403 }
    );
  }

  const env = getEnv();
  const rl = checkRateLimit(`upload:${user.id}`, env.DAILY_UPLOAD_LIMIT, 24 * 60 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Daily upload limit reached. Please try again tomorrow." },
      { status: 429 }
    );
  }

  const formData = await req.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: "Multipart form data required" }, { status: 400 });
  }

  const file = formData.get("file");
  const subjectId = String(formData.get("subjectId") ?? "");
  const unitIdRaw = formData.get("unitId");
  const unitId = unitIdRaw ? String(unitIdRaw) : null;
  const titleInput = String(formData.get("title") ?? "").trim();

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "PDF file is required" }, { status: 400 });
  }
  if (!subjectId) {
    return NextResponse.json({ error: "Subject selection is required" }, { status: 400 });
  }

  const maxBytes = env.MAX_PDF_SIZE_MB * 1024 * 1024;
  if (file.size === 0 || file.size > maxBytes) {
    return NextResponse.json(
      { error: `File size must be between 1 byte and ${env.MAX_PDF_SIZE_MB} MB.` },
      { status: 400 }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!isValidPdfSignature(buffer)) {
    return NextResponse.json(
      { error: "Invalid file signature. Only genuine PDF files are accepted." },
      { status: 400 }
    );
  }

  const subject = await prisma.subject.findFirst({
    where: {
      id: subjectId,
      deletedAt: null,
      OR: [{ userId: user.id }, { isCustom: false }],
    },
  });
  if (!subject) {
    return NextResponse.json({ error: "Selected subject not found" }, { status: 404 });
  }

  const sha256Hash = crypto.createHash("sha256").update(buffer).digest("hex");
  const storageKey = `${user.id}/${Date.now()}-${crypto.randomUUID()}.pdf`;

  await putPrivateObject(storageKey, buffer, "application/pdf");

  const doc = await prisma.document.create({
    data: {
      userId: user.id,
      subjectId,
      unitId,
      title: titleInput || file.name.replace(/\.pdf$/i, ""),
      originalFileName: file.name,
      storageKey,
      mimeType: "application/pdf",
      fileSizeBytes: buffer.length,
      sha256Hash,
      status: "QUEUED",
    },
  });

  await recordAuditLog({
    userId: user.id,
    action: "DOCUMENT_UPLOAD",
    resource: "Document",
    resourceId: doc.id,
    metadata: { fileSizeBytes: buffer.length, subjectId },
  });

  await enqueueDocumentProcessing(doc.id);

  return NextResponse.json({ document: doc }, { status: 201 });
}
