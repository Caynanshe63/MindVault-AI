import { prisma } from "../../lib/prisma.js";
import { HttpError } from "../../lib/http-error.js";
import { PLAN_LIMITS, startOfToday } from "../../lib/plans.js";
import type { Plan, UsageKind } from "../../generated/prisma/client.js";

/** Usage kinds that count toward the plan's daily AI request limit. Embeddings do not. */
export const AI_REQUEST_KINDS: UsageKind[] = ["AI_CHAT", "AI_SUMMARY", "AI_NOTE_TOOL"];

export async function aiRequestsToday(userId: string) {
  return prisma.usageRecord.count({ where: { userId, kind: { in: AI_REQUEST_KINDS }, createdAt: { gte: startOfToday() } } });
}

export type Reservation = {
  /** Records what the request actually cost once it succeeds. */
  commit: (cost: { model: string; tokens: number | null }) => Promise<void>;
  /** Gives the request back when the provider failed, so users are not charged for errors. */
  release: () => Promise<void>;
};

/**
 * Claims one AI request against today's limit before calling the provider.
 * Insert-then-count means two simultaneous requests can never both slip past
 * the limit (at worst both are refused), with no lock needed.
 */
export async function reserveAiRequest(user: { id: string; plan: Plan }, kind: UsageKind): Promise<Reservation> {
  const limit = PLAN_LIMITS[user.plan].aiRequestsPerDay;
  const record = await prisma.usageRecord.create({ data: { userId: user.id, kind, quantity: 1 } });
  const release = async () => {
    await prisma.usageRecord.deleteMany({ where: { id: record.id } });
  };

  if ((await aiRequestsToday(user.id)) > limit) {
    await release();
    throw new HttpError(429, "AI_LIMIT_REACHED", `You have used all ${limit} AI requests for today. The limit resets at midnight.`, {
      limit,
    });
  }

  return {
    release,
    commit: async ({ model, tokens }) => {
      await prisma.usageRecord.update({ where: { id: record.id }, data: { model, tokens } });
    },
  };
}
