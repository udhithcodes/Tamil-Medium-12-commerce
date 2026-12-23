import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { logEvent } from "./logger";

export interface AuditInput {
  userId?: string | null;
  action: string;
  resource: string;
  resourceId?: string | null;
  ipAddress?: string | null;
  metadata?: Record<string, unknown>;
}

export async function recordAuditLog(input: AuditInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: input.userId ?? null,
        action: input.action,
        resource: input.resource,
        resourceId: input.resourceId ?? null,
        ipAddress: input.ipAddress ?? null,
        metadata: (input.metadata ?? {}) as Prisma.InputJsonValue,
      },
    });
  } catch (error) {
    logEvent("warn", "Failed to persist audit log", {
      action: input.action,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
