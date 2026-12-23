import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getEnv } from "@/lib/env";

const LOCAL_PRIVATE_DIR =
  process.env.LOCAL_STORAGE_DIR ??
  (process.env.VERCEL
    ? path.join("/tmp", "asc-private")
    : path.basename(process.cwd()) === "frontend"
      ? path.resolve(process.cwd(), "..", "storage", "private")
      : path.join(process.cwd(), "storage", "private"));

function isS3Configured(): boolean {
  const env = getEnv();
  return Boolean(env.S3_ENDPOINT && env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY);
}

function getS3Client(): S3Client {
  const env = getEnv();
  return new S3Client({
    region: env.S3_REGION,
    endpoint: env.S3_ENDPOINT,
    forcePathStyle: env.S3_FORCE_PATH_STYLE === "true",
    credentials: {
      accessKeyId: env.S3_ACCESS_KEY_ID,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    },
  });
}

export async function putPrivateObject(
  key: string,
  buffer: Buffer,
  contentType: string
): Promise<void> {
  if (isS3Configured()) {
    const env = getEnv();
    await getS3Client().send(
      new PutObjectCommand({
        Bucket: env.S3_BUCKET,
        Key: key,
        Body: buffer,
        ContentType: contentType,
      })
    );
    return;
  }

  const safePath = path.join(LOCAL_PRIVATE_DIR, key);
  await fs.mkdir(path.dirname(safePath), { recursive: true });
  await fs.writeFile(safePath, buffer);
}

export async function getPrivateObjectBuffer(key: string): Promise<Buffer> {
  if (isS3Configured()) {
    const env = getEnv();
    const res = await getS3Client().send(
      new GetObjectCommand({
        Bucket: env.S3_BUCKET,
        Key: key,
      })
    );
    const bytes = await res.Body?.transformToByteArray();
    if (!bytes) {
      throw new Error("Stored object body is empty");
    }
    return Buffer.from(bytes);
  }

  const safePath = path.join(LOCAL_PRIVATE_DIR, key);
  return fs.readFile(safePath);
}

export async function deletePrivateObject(key: string): Promise<void> {
  if (isS3Configured()) {
    const env = getEnv();
    await getS3Client().send(
      new DeleteObjectCommand({
        Bucket: env.S3_BUCKET,
        Key: key,
      })
    );
    return;
  }

  const safePath = path.join(LOCAL_PRIVATE_DIR, key);
  await fs.unlink(safePath).catch(() => {});
}

export async function createSignedDownloadUrl(
  documentId: string,
  storageKey: string,
  expiresInSeconds = 300
): Promise<string> {
  if (isS3Configured()) {
    const env = getEnv();
    return getSignedUrl(
      getS3Client(),
      new GetObjectCommand({
        Bucket: env.S3_BUCKET,
        Key: storageKey,
      }),
      { expiresIn: expiresInSeconds }
    );
  }

  const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
  const sig = signLocalDownloadToken(documentId, exp);
  return `/api/documents/${documentId}/download?exp=${exp}&sig=${sig}`;
}

export function signLocalDownloadToken(documentId: string, exp: number): string {
  const secret = getEnv().SESSION_SECRET;
  return crypto
    .createHmac("sha256", secret)
    .update(`${documentId}:${exp}`)
    .digest("hex");
}

export function verifyLocalDownloadToken(
  documentId: string,
  expStr: string | null,
  sig: string | null
): boolean {
  if (!expStr || !sig) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const expected = signLocalDownloadToken(documentId, exp);
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig));
}
