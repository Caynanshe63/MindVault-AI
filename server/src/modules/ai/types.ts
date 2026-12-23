/** Must match the `vector(768)` column on Embedding. */
export const EMBEDDING_DIMENSIONS = 768;

export type ChatTurn = { role: "user" | "assistant"; content: string };

export type Generation = {
  text: string;
  model: string;
  inputTokens: number | null;
  outputTokens: number | null;
};

/**
 * Everything the app needs from an AI vendor. Swapping vendors means adding one
 * implementation here; no other module talks to a vendor API directly (PRD 6.4).
 */
export interface AiProvider {
  readonly name: string;
  readonly chatModel: string;
  readonly embeddingModel: string;
  /** Cosine similarity below which a chunk is treated as unrelated to the question. */
  readonly relevanceFloor: number;
  /** One unit-length vector of EMBEDDING_DIMENSIONS per input text, in order. */
  embed(texts: string[], purpose: "document" | "query"): Promise<number[][]>;
  generate(input: { system: string; turns: ChatTurn[]; maxOutputTokens?: number }): Promise<Generation>;
}

/** Scales a vector to unit length so cosine distance behaves consistently across models. */
export function normalize(vector: number[]): number[] {
  const length = Math.hypot(...vector);
  return length === 0 ? vector : vector.map((v) => v / length);
}
