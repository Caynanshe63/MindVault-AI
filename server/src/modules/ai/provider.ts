import { env } from "../../config/env.js";
import { HttpError } from "../../lib/http-error.js";
import { GeminiProvider } from "./providers/gemini.js";
import { MockProvider } from "./providers/mock.js";

export * from "./types.js";
import type { AiProvider } from "./types.js";

let cached: AiProvider | null | undefined;

/** The configured provider, or null when AI is switched off (no API key). */
export function getAiProvider(): AiProvider | null {
  if (cached !== undefined) return cached;
  if (env.AI_PROVIDER === "mock") {
    cached = new MockProvider();
  } else if (env.GEMINI_API_KEY) {
    cached = new GeminiProvider(env.GEMINI_API_KEY, env.GEMINI_MODEL, env.GEMINI_EMBEDDING_MODEL);
  } else {
    cached = null;
  }
  return cached;
}

export function requireAiProvider(): AiProvider {
  const provider = getAiProvider();
  if (!provider) {
    throw new HttpError(503, "AI_NOT_CONFIGURED", "AI features are not configured on this server yet.");
  }
  return provider;
}
