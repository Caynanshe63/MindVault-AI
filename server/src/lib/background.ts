/**
 * Work that runs after the response is sent (AI indexing). A long-lived server simply lets
 * it finish; a serverless host freezes the instance once the response is out, so its
 * adapter asks for `settleBackgroundWork()` and hands that promise to the platform
 * (Netlify's `context.waitUntil`).
 */
const pending = new Set<Promise<unknown>>();

export function runInBackground(task: Promise<unknown>): void {
  const tracked = task.catch(() => {}).finally(() => pending.delete(tracked));
  pending.add(tracked);
}

/** Resolves once every background task, including ones started by other tasks, has finished. */
export async function settleBackgroundWork(): Promise<void> {
  while (pending.size > 0) await Promise.allSettled([...pending]);
}
