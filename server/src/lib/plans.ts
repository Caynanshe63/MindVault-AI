import type { Plan } from "../generated/prisma/client.js";

const MB = 1024 * 1024;

/** Per-plan limits (PRD section 10). Enforced on the server; the UI only displays them. */
export const PLAN_LIMITS: Record<Plan, { storageBytes: number; maxFileBytes: number; aiRequestsPerDay: number }> = {
  FREE: { storageBytes: 100 * MB, maxFileBytes: 10 * MB, aiRequestsPerDay: 20 },
  PRO: { storageBytes: 5 * 1024 * MB, maxFileBytes: 50 * MB, aiRequestsPerDay: 500 },
};

/** Largest file any plan may upload; the multipart parser rejects anything bigger before buffering it. */
export const MAX_UPLOAD_BYTES = Math.max(...Object.values(PLAN_LIMITS).map((l) => l.maxFileBytes));

/** Daily limits reset at the server's local midnight. */
export function startOfToday(): Date {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
}
