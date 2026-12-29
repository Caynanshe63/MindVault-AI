import type { Plan } from "../generated/prisma/client.js";
import { env } from "../config/env.js";

const MB = 1024 * 1024;

/**
 * Some hosts cap the request body (Netlify Functions: ~4.5 MB of binary upload). MAX_UPLOAD_MB
 * lowers every plan's file limit to fit, so users get a clear message instead of a gateway error.
 */
const hostCap = env.MAX_UPLOAD_MB ? env.MAX_UPLOAD_MB * MB : Infinity;
const fileCap = (bytes: number) => Math.min(bytes, hostCap);

/** Per-plan limits (PRD section 10). Enforced on the server; the UI only displays them. */
export const PLAN_LIMITS: Record<Plan, { storageBytes: number; maxFileBytes: number; aiRequestsPerDay: number }> = {
  FREE: { storageBytes: 100 * MB, maxFileBytes: fileCap(10 * MB), aiRequestsPerDay: 20 },
  PRO: { storageBytes: 5 * 1024 * MB, maxFileBytes: fileCap(50 * MB), aiRequestsPerDay: 500 },
};

/** Largest file any plan may upload; the multipart parser rejects anything bigger before buffering it. */
export const MAX_UPLOAD_BYTES = Math.max(...Object.values(PLAN_LIMITS).map((l) => l.maxFileBytes));

/** Daily limits reset at the server's local midnight. */
export function startOfToday(): Date {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
}
