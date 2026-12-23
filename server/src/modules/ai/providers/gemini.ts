import { HttpError } from "../../../lib/http-error.js";
import { EMBEDDING_DIMENSIONS, normalize, type AiProvider, type ChatTurn, type Generation } from "../types.js";

const BASE_URL = "https://generativelanguage.googleapis.com/v1beta";
const EMBED_BATCH = 100; // batchEmbedContents accepts at most 100 requests per call
const TIMEOUT_MS = 60_000;

type GeminiPart = { text?: string; thought?: boolean };
type GenerateResponse = {
  candidates?: { content?: { parts?: GeminiPart[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  modelVersion?: string;
};
type BatchEmbedResponse = { embeddings?: { values?: number[] }[] };

/** Google Gemini over its REST API (no SDK dependency). */
export class GeminiProvider implements AiProvider {
  readonly name = "gemini";
  readonly relevanceFloor = 0.45;

  constructor(
    private readonly apiKey: string,
    readonly chatModel: string,
    readonly embeddingModel: string,
  ) {}

  async embed(texts: string[], purpose: "document" | "query"): Promise<number[][]> {
    const taskType = purpose === "document" ? "RETRIEVAL_DOCUMENT" : "RETRIEVAL_QUERY";
    const model = `models/${this.embeddingModel}`;
    const vectors: number[][] = [];

    for (let i = 0; i < texts.length; i += EMBED_BATCH) {
      const batch = texts.slice(i, i + EMBED_BATCH);
      const body = {
        requests: batch.map((text) => ({
          model,
          content: { parts: [{ text }] },
          taskType,
          outputDimensionality: EMBEDDING_DIMENSIONS,
        })),
      };
      const data = await this.call<BatchEmbedResponse>(`${model}:batchEmbedContents`, body);
      const embeddings = data.embeddings ?? [];
      if (embeddings.length !== batch.length) {
        throw new HttpError(502, "AI_PROVIDER_ERROR", "The AI provider returned an unexpected embedding response.");
      }
      for (const e of embeddings) {
        const values = e.values ?? [];
        if (values.length !== EMBEDDING_DIMENSIONS) {
          throw new HttpError(502, "AI_PROVIDER_ERROR", "The AI provider returned embeddings of the wrong size.");
        }
        // Reduced-dimension Gemini embeddings are not unit length; normalize for cosine search.
        vectors.push(normalize(values));
      }
    }
    return vectors;
  }

  async generate({ system, turns, maxOutputTokens = 4096 }: { system: string; turns: ChatTurn[]; maxOutputTokens?: number }): Promise<Generation> {
    const data = await this.call<GenerateResponse>(`models/${this.chatModel}:generateContent`, {
      systemInstruction: { parts: [{ text: system }] },
      contents: turns.map((t) => ({ role: t.role === "assistant" ? "model" : "user", parts: [{ text: t.content }] })),
      generationConfig: { temperature: 0.3, maxOutputTokens },
    });

    if (data.promptFeedback?.blockReason) {
      throw new HttpError(422, "AI_BLOCKED", "The AI provider declined to answer this request.");
    }
    const candidate = data.candidates?.[0];
    const text = (candidate?.content?.parts ?? [])
      .filter((p) => !p.thought)
      .map((p) => p.text ?? "")
      .join("")
      .trim();
    if (!text) {
      const reason = candidate?.finishReason;
      throw new HttpError(
        502,
        "AI_EMPTY_RESPONSE",
        reason === "SAFETY" ? "The AI provider declined to answer this request." : "The AI provider returned an empty answer. Please try again.",
      );
    }

    return {
      text,
      model: data.modelVersion ?? this.chatModel,
      inputTokens: data.usageMetadata?.promptTokenCount ?? null,
      outputTokens: data.usageMetadata?.candidatesTokenCount ?? null,
    };
  }

  private async call<T>(path: string, body: unknown): Promise<T> {
    let res: Response;
    try {
      res = await fetch(`${BASE_URL}/${path}`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": this.apiKey },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (err) {
      console.error("Gemini request failed", err instanceof Error ? err.message : err);
      throw new HttpError(503, "AI_UNAVAILABLE", "The AI service could not be reached. Please try again.");
    }

    if (!res.ok) {
      // Log the vendor's message server-side only; it can mention keys, quotas or project details.
      const detail = await res.text().catch(() => "");
      console.error(`Gemini ${path} -> ${res.status}: ${detail.slice(0, 500)}`);
      if (res.status === 429 || res.status === 503) {
        throw new HttpError(503, "AI_BUSY", "The AI service is busy right now. Please try again in a minute.");
      }
      throw new HttpError(502, "AI_PROVIDER_ERROR", "The AI service returned an error. Please try again.");
    }
    return (await res.json()) as T;
  }
}
