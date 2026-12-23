import { describe, it, expect } from "vitest";
import {
  convertBaminiToUnicode,
  detectLanguage,
  detectLegacyTamilFont,
} from "@/lib/documents/tamil-font";

describe("Tamil & English language and legacy font detection", () => {
  it("detects Unicode Tamil text", () => {
    const sample =
      "தமிழ்நாடு மாநிலப் பாடத்திட்டம் வகுப்பு 12 வணிகவியல் மேலாண்மைத் தத்துவங்கள்";
    expect(detectLanguage(sample)).toBe("TAMIL");
    expect(detectLegacyTamilFont(sample)).toBe(false);
  });

  it("detects English text", () => {
    const sample =
      "Management is the process of designing and maintaining an environment for goals.";
    expect(detectLanguage(sample)).toBe("ENGLISH");
    expect(detectLegacyTamilFont(sample)).toBe(false);
  });

  it("detects Bilingual Tamil + English text", () => {
    const sample =
      "Unit 1 Principles of Management - மேலாண்மைத் தத்துவங்கள் மற்றும் குறியிலக்கு மேலாண்மை";
    expect(detectLanguage(sample)).toBe("BILINGUAL");
  });

  it("flags Bamini / legacy non-Unicode Tamil encoding and decodes it to Unicode Tamil", () => {
    const baminiSample = "I. rhpahd tpilia Njh;e;njL:\n1. Nkyhz;ik vd;gJ";
    expect(detectLegacyTamilFont(baminiSample)).toBe(true);
    const decoded = convertBaminiToUnicode(baminiSample);
    expect(decoded).toContain("சரியான விடையை தேர்ந்தெடு");
    expect(decoded).toContain("மேலாண்மை என்பது");
  });
});
