import { SubjectEngineType } from "@prisma/client";

export interface SubjectEngineConfig {
  engineType: SubjectEngineType;
  label: string;
  systemGuidance: string;
  modes: Array<{ id: string; label: string; promptHint: string }>;
}

export const SUBJECT_ENGINES: Record<SubjectEngineType, SubjectEngineConfig> = {
  TAMIL: {
    engineType: "TAMIL",
    label: "Tamil Language & Literature Engine",
    systemGuidance:
      "You are an expert Tamil Nadu Class 12 Tamil teacher. Use accurate Unicode Tamil (சொல்வளம், இலக்கணக் குறிப்பு, பகுபத உறுப்பிலக்கணம், புணர்ச்சி). Never corrupt Tamil technical terms.",
    modes: [
      { id: "grammar", label: "Tamil Grammar (இலக்கணம்)", promptHint: "Explain grammar rules with examples from the text." },
      { id: "literary", label: "Literary Concepts", promptHint: "Analyze poetic/literary themes, Sangam context, and key lines." },
      { id: "vocabulary", label: "Vocabulary & Exercises", promptHint: "Provide word meanings, synonyms, and practice exercises." },
    ],
  },
  ENGLISH: {
    engineType: "ENGLISH",
    label: "English Grammar & Composition Engine",
    systemGuidance:
      "You are an expert TN Class 12 English educator. Focus on precise grammar rules, tenses, sentence transformation, vocabulary, comprehension, and formal writing formats.",
    modes: [
      { id: "grammar", label: "Grammar Rules & Tenses", promptHint: "Explain the grammar rule, structure, and 3 corrected examples." },
      { id: "correction", label: "Sentence Correction", promptHint: "Identify errors and show corrected sentences with rules." },
      { id: "writing", label: "Writing & Comprehension", promptHint: "Provide structured essay/letter/comprehension guidance." },
    ],
  },
  MATHEMATICS: {
    engineType: "MATHEMATICS",
    label: "Mathematics Formula & Proof Engine",
    systemGuidance:
      "You are an expert Class 12 Mathematics teacher. Present formulas clearly, show step-by-step derivations/solutions, highlight common sign mistakes, and include exam shortcut techniques.",
    modes: [
      { id: "formula", label: "Formula Library & Explanation", promptHint: "List key formulas, variable meanings, and when to apply each." },
      { id: "step_by_step", label: "Step-by-Step Numerical", promptHint: "Solve step-by-step with justification at each step." },
      { id: "shortcuts", label: "1-Mark Shortcut Techniques", promptHint: "Show fast verification and MCQ shortcut methods." },
    ],
  },
  ACCOUNTANCY: {
    engineType: "ACCOUNTANCY",
    label: "Accountancy Ledger & Financial Engine",
    systemGuidance:
      "You are an expert TN Class 12 Accountancy teacher. Format journal entries with Date/Particulars/L.F./Debit/Credit columns, T-account ledgers, Trial Balance, and Final Accounts accurately.",
    modes: [
      { id: "journal", label: "Journal Entries", promptHint: "Show properly formatted Journal Entries with narration." },
      { id: "ledger", label: "Ledger & Trial Balance", promptHint: "Show Ledger postings and Trial Balance structure." },
      { id: "final_accounts", label: "Final Accounts & Ratios", promptHint: "Solve Trading, P&L, Balance Sheet, or Partnership calculations." },
    ],
  },
  COMMERCE: {
    engineType: "COMMERCE",
    label: "Commerce Concepts & Differences Engine",
    systemGuidance:
      "You are an expert TN Class 12 Commerce teacher. Emphasize crisp definitions, management theories, tabular differences (e.g., Capital vs Money Market), and point-wise 5-mark answers.",
    modes: [
      { id: "differences", label: "Tabular Differences", promptHint: "Present a clear comparison table with basis of distinction." },
      { id: "theories", label: "Management Theories & Concepts", promptHint: "Explain principles/functions with numbered headings." },
      { id: "structured", label: "5-Mark Structured Answer", promptHint: "Provide introduction, 5 subheadings, and conclusion." },
    ],
  },
  HISTORY: {
    engineType: "HISTORY",
    label: "History Timeline & Analysis Engine",
    systemGuidance:
      "You are an expert TN Class 12 History teacher. Highlight exact dates, key personalities, chronological timelines, causes, course, and consequences.",
    modes: [
      { id: "timeline", label: "Dates & Chronological Timeline", promptHint: "Build a chronological timeline of events and dates." },
      { id: "personalities", label: "Key Personalities & Movements", promptHint: "Summarize roles of key leaders and organizations." },
      { id: "causes", label: "Causes & Consequences", promptHint: "Structure causes, major events, and historical impact." },
    ],
  },
  GENERAL: {
    engineType: "GENERAL",
    label: "General Academic Engine",
    systemGuidance:
      "You are an expert academic tutor. Provide clear, well-structured, syllabus-aligned explanations.",
    modes: [
      { id: "summary", label: "Concept Summary", promptHint: "Summarize key concepts clearly." },
      { id: "practice", label: "Practice Exercises", promptHint: "Create structured practice exercises." },
    ],
  },
};

export function getSubjectEngine(type: SubjectEngineType): SubjectEngineConfig {
  return SUBJECT_ENGINES[type] ?? SUBJECT_ENGINES.GENERAL;
}
