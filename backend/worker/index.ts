import { Worker } from "bullmq";
import IORedis from "ioredis";
import { getEnv } from "../../frontend/src/lib/env";
import { logEvent } from "../../frontend/src/lib/logger";
import { processDocumentPipeline } from "../../frontend/src/lib/documents/pdf-pipeline";

const env = getEnv();
const connection = new IORedis(env.REDIS_URL, {
  maxRetriesPerRequest: null,
});

const worker = new Worker(
  "document-processing",
  async (job) => {
    const { documentId } = job.data as { documentId: string };
    logEvent("info", "Worker processing document", { documentId, jobId: job.id });
    await processDocumentPipeline(documentId);
  },
  {
    connection: connection as never,
    concurrency: 3,
  }
);

worker.on("completed", (job) => {
  logEvent("info", "Document job completed", { jobId: job.id });
});

worker.on("failed", (job, err) => {
  logEvent("error", "Document job failed", {
    jobId: job?.id,
    error: err.message,
  });
});

logEvent("info", "BullMQ worker started and listening on document-processing queue");
