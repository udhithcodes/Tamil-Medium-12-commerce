import { describe, it, expect } from "vitest";
import {
  isValidPdfSignature,
  chunkPageText,
  detectChapterHeadings,
} from "@/lib/documents/pdf-pipeline";

describe("PDF pipeline utilities", () => {
  it("validates %PDF- magic bytes", () => {
    expect(isValidPdfSignature(Buffer.from("%PDF-1.7\n..."))).toBe(true);
    expect(isValidPdfSignature(Buffer.from("MZ\x90\x00"))).toBe(false);
  });

  it("splits long text into overlapping chunks", () => {
    const text = "word ".repeat(600);
    const chunks = chunkPageText(text, 500, 50);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks[0]!.length).toBeLessThanOrEqual(500);
  });

  it("detects English and Tamil chapter headings with page ranges", () => {
    const pages = [
      { pageNumber: 1, text: "Chapter 1: Principles of Management\nContent here" },
      { pageNumber: 2, text: "More content on management" },
      { pageNumber: 3, text: "அலகு 2: நிதிச் சந்தைகள்\nCapital market details" },
    ];
    const chapters = detectChapterHeadings(pages);
    expect(chapters).toHaveLength(2);
    expect(chapters[0]).toMatchObject({ chapterNumber: 1, startPage: 1, endPage: 2 });
    expect(chapters[1]).toMatchObject({ chapterNumber: 2, startPage: 3, endPage: 3 });
  });

  it("detects Tamil study-guide chapter boundaries from MCQ headers", () => {
    const pages = [
      { pageNumber: 1, text: "Cover Page" },
      { pageNumber: 2, text: "I. சரியான விடையை தேர்ந்தெடு:\n1. மேலாண்மை என்பது..." },
      { pageNumber: 3, text: "More questions for chapter 1" },
      { pageNumber: 4, text: "I. சரியான விடையை தேர்ந்தெடு:\n1. மேலாண்மையின் செயல்பாடுகளில்..." },
    ];
    const chapters = detectChapterHeadings(pages);
    expect(chapters).toHaveLength(2);
    expect(chapters[0]).toMatchObject({ chapterNumber: 1, startPage: 2, endPage: 3 });
    expect(chapters[1]).toMatchObject({ chapterNumber: 2, startPage: 4, endPage: 4 });
  });
});
