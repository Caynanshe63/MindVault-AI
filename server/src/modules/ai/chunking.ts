export type TextChunk = { content: string; pageNumber: number | null };

const CHUNK_SIZE = 1200; // characters (~300 tokens): small enough to cite precisely
const OVERLAP = 150; // context carried into the next chunk so ideas split across a boundary still match
/** Keeps embedding cost bounded for very large documents; text past this point is not searchable by AI. */
export const MAX_CHUNKS_PER_RESOURCE = 300;

/** Splits one block of text on paragraph, then sentence, then word boundaries. */
function split(text: string): string[] {
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  // Break oversized paragraphs into sentence-sized pieces (hard-cutting a sentence only as a last resort).
  const pieces: string[] = [];
  for (const paragraph of paragraphs) {
    if (paragraph.length <= CHUNK_SIZE) {
      pieces.push(paragraph);
      continue;
    }
    for (const sentence of paragraph.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) ?? [paragraph]) {
      for (let i = 0; i < sentence.length; i += CHUNK_SIZE) pieces.push(sentence.slice(i, i + CHUNK_SIZE).trim());
    }
  }

  const chunks: string[] = [];
  let current = "";
  for (const piece of pieces) {
    if (current && current.length + piece.length + 1 > CHUNK_SIZE) {
      chunks.push(current);
      const tail = current.slice(-OVERLAP);
      const wordStart = tail.indexOf(" ");
      current = wordStart >= 0 ? tail.slice(wordStart + 1) : "";
    }
    current = current ? `${current} ${piece}` : piece;
  }
  if (current) chunks.push(current);
  return chunks;
}

/**
 * Turns a resource's text into retrieval chunks. Document pages are separated by
 * form feeds (see text-extraction), so each chunk can cite the page it came from.
 */
export function chunkText(text: string): TextChunk[] {
  const pages = text.split("\f");
  const paged = pages.length > 1;
  const chunks: TextChunk[] = [];

  for (const [i, page] of pages.entries()) {
    for (const content of split(page)) {
      chunks.push({ content, pageNumber: paged ? i + 1 : null });
      if (chunks.length >= MAX_CHUNKS_PER_RESOURCE) return chunks;
    }
  }
  return chunks;
}
