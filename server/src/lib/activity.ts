import { prisma } from "./prisma.js";
import type { ActivityAction, Prisma } from "../generated/prisma/client.js";

/**
 * Records a user activity for the dashboard feed. Never fails the request:
 * activity is a side effect, so errors are logged and swallowed.
 */
export async function recordActivity(
  userId: string,
  action: ActivityAction,
  resourceId: string | null,
  metadata?: Prisma.InputJsonValue,
) {
  try {
    await prisma.activity.create({
      data: { userId, action, resourceId, ...(metadata !== undefined && { metadata }) },
    });
  } catch (err) {
    console.error("Failed to record activity", err);
  }
}
