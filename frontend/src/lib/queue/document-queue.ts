import { Queue } from "bullmq";
import IORedis from "ioredis";
import { getEnv } from "@/lib/env";
import { logEvent } from "@/lib/logger";
import { processDocumentPipeline } from "@/lib/documents/pdf-pipeline";

let queueInstance: Queue | null = null;
let redisUnavailable = false;

function shouldUseRedis(): boolean {
  if (redisUnavailable) return false;
  const redisUrl = getEnv().REDIS_URL.trim();
  if (!redisUrl) return false;
  // On Vercel serverless, localhost Redis does not exist
  if (process.env.VERCEL && /localhost|127\.0\.0\.1/.test(redisUrl)) {
    return false;
  }
  return true;
}

function getQueue(): Queue | null {
  if (!shouldUseRedis()) return null;
  if (queueInstance) return queueInstance;
  try {
    const connection = new IORedis(getEnv().REDIS_URL, {
      maxRetriesPerRequest: 1,
      lazyConnect: true,
      enableOfflineQueue: false,
      connectTimeout: 3000,
      retryStrategy: () => null,
    });
    connection.on("error", () => {
      redisUnavailable = true;
    });
    queueInstance = new Queue("document-processing", {
      connection: connection as never,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: "exponential", delay: 2000 },
        removeOnComplete: 50,
        removeOnFail: 100,
      },
    });
    return queueInstance;
  } catch {
    redisUnavailable = true;
    return null;
  }
}

export async function enqueueDocumentProcessing(documentId: string): Promise<void> {
  const q = getQueue();
  if (q) {
    try {
      await q.add("process-pdf", { documentId }, { jobId: `doc-${documentId}-${Date.now()}` });
      return;
    } catch (err) {
      logEvent("warn", "Redis queue unavailable, running document pipeline in-process", {
        documentId,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  // On serverless (Vercel), await so the function doesn't terminate mid-processing.
  if (process.env.VERCEL) {
    await processDocumentPipeline(documentId);
  } else {
    void processDocumentPipeline(documentId);
  }
}
