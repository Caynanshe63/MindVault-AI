import { describe, expect, it } from "vitest";
import { chunkText, MAX_CHUNKS_PER_RESOURCE } from "../src/modules/ai/chunking.js";

describe("chunkText", () => {
  it("keeps short text in one chunk without a page number", () => {
    expect(chunkText("Title\n\nA short note.")).toEqual([{ content: "Title A short note.", pageNumber: null }]);
  });

  it("returns nothing for empty text", () => {
    expect(chunkText("   \n\n  ")).toEqual([]);
  });

  it("numbers chunks by page when pages are separated by form feeds", () => {
    const chunks = chunkText("Report\n\nPage one text\fPage two text\fPage three text");
    expect(chunks.map((c) => c.pageNumber)).toEqual([1, 2, 3]);
    expect(chunks[0]!.content).toContain("Report"); // the title belongs to page 1
    expect(chunks[2]!.content).toBe("Page three text");
  });

  it("splits long text into chunks of bounded size with overlap", () => {
    const sentences = Array.from({ length: 80 }, (_, i) => `Sentence number ${i} talks about topic ${i}.`).join(" ");
    const chunks = chunkText(sentences);
    expect(chunks.length).toBeGreaterThan(1);
    for (const c of chunks) expect(c.content.length).toBeLessThanOrEqual(1400);
    // The end of one chunk reappears at the start of the next.
    expect(chunks[0]!.content.slice(-160)).toContain(chunks[1]!.content.slice(0, 30));
    // Nothing is lost.
    for (const n of [0, 40, 79]) expect(chunks.some((c) => c.content.includes(`Sentence number ${n} `))).toBe(true);
  });

  it("hard-splits a single enormous word", () => {
    const chunks = chunkText("x".repeat(5000));
    expect(chunks.length).toBeGreaterThanOrEqual(4);
    expect(chunks.every((c) => c.content.length <= 1400)).toBe(true);
  });

  it("caps the number of chunks for huge documents", () => {
    const pages = Array.from({ length: 1000 }, (_, i) => `Page ${i} `.repeat(20)).join("\f");
    expect(chunkText(pages)).toHaveLength(MAX_CHUNKS_PER_RESOURCE);
  });
});
