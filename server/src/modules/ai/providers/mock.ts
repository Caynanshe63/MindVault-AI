import { createHash } from "node:crypto";
import { EMBEDDING_DIMENSIONS, normalize, type AiProvider, type ChatTurn, type Generation } from "../types.js";

const words = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [];

function bucket(word: string): number {
  return createHash("sha1").update(word).digest().readUInt32BE(0) % EMBEDDING_DIMENSIONS;
}

/**
 * Offline stand-in for development and tests (never allowed in production).
 * Embeddings are hashed bag-of-words, so texts sharing words score as similar;
 * answers just quote the sources so the whole RAG pipeline can be exercised.
 */
export class MockProvider implements AiProvider {
  readonly name = "mock";
  readonly chatModel = "mock-chat";
  readonly embeddingModel = "mock-embedding";
  readonly relevanceFloor = 0.05;

  async embed(texts: string[]): Promise<number[][]> {
    return texts.map((text) => {
      const vector = new Array<number>(EMBEDDING_DIMENSIONS).fill(0);
      for (const word of words(text)) vector[bucket(word)]! += 1;
      return normalize(vector);
    });
  }

  async generate({ turns }: { system: string; turns: ChatTurn[] }): Promise<Generation> {
    const prompt = turns.at(-1)?.content ?? "";
    const sources = [...prompt.matchAll(/^\[(\d+)\] (.+)$/gm)].map((m) => `[${m[1]}] ${m[2]}`);
    const text = prompt.startsWith("Summarize")
      ? `**Overview.** Mock summary of ${prompt.length} characters.\n\n- Key point one\n- Key point two`
      : sources.length > 0
        ? `Mock answer drawn from your knowledge ${sources.map((s) => s.slice(0, 3)).join(" ")}.\n\nSources considered:\n${sources.join("\n")}`
        : "I couldn't find anything about that in your saved knowledge.";
    return { text, model: this.chatModel, inputTokens: Math.ceil(prompt.length / 4), outputTokens: Math.ceil(text.length / 4) };
  }
}
