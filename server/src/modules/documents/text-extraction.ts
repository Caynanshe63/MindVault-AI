import { extractText, getDocumentProxy } from "unpdf";

/** Page separator inside `Document.extractedText`, so chunks can later cite page numbers. */
export const PAGE_BREAK = "\f";

/** Caps stored text so one huge file cannot bloat the database. */
const MAX_TEXT_CHARS = 2_000_000;

export type SupportedKind = "pdf" | "text";

export const SUPPORTED_TYPES: Record<string, { kind: SupportedKind; mime: string }> = {
  ".pdf": { kind: "pdf", mime: "application/pdf" },
  ".txt": { kind: "text", mime: "text/plain" },
  ".md": { kind: "text", mime: "text/markdown" },
};

/**
 * Decides the file kind from its extension AND its bytes: the browser-reported MIME type
 * is user-controlled and never trusted on its own.
 */
export function detectKind(fileName: string, data: Buffer): { kind: SupportedKind; mime: string } | null {
  const ext = fileName.toLowerCase().match(/\.[a-z0-9]+$/)?.[0] ?? "";
  const type = SUPPORTED_TYPES[ext];
  if (!type) return null;

  if (type.kind === "pdf") {
    return data.subarray(0, 5).toString("latin1") === "%PDF-" ? type : null;
  }

  // Text: must be valid UTF-8 with no NUL bytes (i.e. not a renamed binary).
  if (data.includes(0)) return null;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(data);
    return type;
  } catch {
    return null;
  }
}

export async function extractDocumentText(kind: SupportedKind, data: Buffer) {
  if (kind === "text") {
    const text = data.toString("utf8").replace(/^\uFEFF/, ""); // strip BOM
    return { text: text.slice(0, MAX_TEXT_CHARS), pageCount: null };
  }

  const pdf = await getDocumentProxy(new Uint8Array(data));
  const { totalPages, text } = await extractText(pdf, { mergePages: false });
  const joined = text.map((page) => page.replace(/[ \t]+\n/g, "\n").trim()).join(PAGE_BREAK);
  return { text: joined.slice(0, MAX_TEXT_CHARS), pageCount: totalPages };
}
