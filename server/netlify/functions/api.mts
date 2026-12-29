/**
 * Netlify Function that serves the whole Express API at /api/*.
 *
 * The Express app runs unchanged inside the function on a loopback port, and each request
 * is forwarded to it. Netlify's CDN serves the React build; the database (Neon) and file
 * storage (Postgres) are unchanged. Work the API starts after responding (AI indexing) is
 * handed to `context.waitUntil`, so the instance is not frozen before it finishes.
 */
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { settleBackgroundWork } from "../../src/lib/background.js";

// Defaults for this host, set before the app reads its config. Dashboard values still win.
process.env.NODE_ENV ??= "production";
process.env.STORAGE_DRIVER ??= "database"; // no persistent disk on Netlify
process.env.SERVE_FRONTEND ??= "false"; // the CDN serves the frontend
process.env.MAX_UPLOAD_MB ??= "4"; // Netlify caps binary request bodies near 4.5 MB

interface NetlifyContext {
  ip: string;
  waitUntil(promise: Promise<unknown>): void;
}

let started: Promise<string> | undefined;

/** Boots Express once per function instance and returns its loopback origin. */
function startApp(): Promise<string> {
  started ??= (async () => {
    const { createApp } = await import("../../src/app.js");
    const server = createServer(createApp());
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  })();
  return started;
}

/** Hop-by-hop headers belong to one connection and are not forwarded. */
const HOP_BY_HOP = ["connection", "keep-alive", "transfer-encoding", "upgrade", "host", "content-length"];

export default async (req: Request, context: NetlifyContext): Promise<Response> => {
  const origin = await startApp();
  const url = new URL(req.url);

  const headers = new Headers(req.headers);
  for (const name of HOP_BY_HOP) headers.delete(name);
  // Express trusts one proxy hop: these give it the real client IP, host and scheme.
  headers.set("x-forwarded-for", context.ip);
  headers.set("x-forwarded-host", url.host);
  headers.set("x-forwarded-proto", url.protocol.slice(0, -1));

  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  const upstream = await fetch(origin + url.pathname + url.search, {
    method: req.method,
    headers,
    body: hasBody ? await req.arrayBuffer() : undefined,
    redirect: "manual",
  });

  context.waitUntil(settleBackgroundWork());

  const responseHeaders = new Headers(upstream.headers);
  for (const name of HOP_BY_HOP) responseHeaders.delete(name);
  return new Response(upstream.body, { status: upstream.status, statusText: upstream.statusText, headers: responseHeaders });
};

export const config = { path: "/api/*" };
