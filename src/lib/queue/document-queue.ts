import { Queue } from "bullmq";
import IORedis from "ioredis";
import { getEnv } from "@/lib/env";
import { logEvent } from "@/lib/logger";
import { processDocumentPipeline } from "@/lib/documents/pdf-pipeline";

let queueInstance: Queue | null = null;

function getQueue(): Queue | null {
  if (queueInstance) return queueInstance;
  try {
    const connection = new IORedis(getEnv().REDIS_URL, {
      maxRetriesPerRequest: null,
      lazyConnect: true,
      enableOfflineQueue: false,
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

  // Fallback in-process async execution when Redis is not running locally
  void processDocumentPipeline(documentId);
}
