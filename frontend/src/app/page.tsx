"use client";

import Link from "next/link";
import { useState } from "react";
import { Navbar } from "@/components/navbar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  FileText,
  Sparkles,
  CheckCircle2,
  Clock,
  BarChart3,
  Languages,
  BookOpenCheck,
  ShieldCheck,
  ArrowRight,
  Brain,
  Target,
} from "lucide-react";

const COMMERCE_UNITS = [
  { name: "Management Process", ta: "மேலாண்மைச் செயல்முறை", desc: "Principles, functions, MBO & MBE (Chapters 1–3)" },
  { name: "Financial Markets & SEBI", ta: "நிதிச் சந்தைகள் & SEBI", desc: "Capital market, money market, stock exchange & SEBI (Chapters 4–8)" },
  { name: "Human Resource Management", ta: "மனித வள மேலாண்மை", desc: "HRM basics, recruitment, selection & training (Chapters 9–12)" },
  { name: "Marketing & Consumer Protection", ta: "சந்தையிடுகை & நுகர்வோர் பாதுகாப்பு", desc: "Marketing mix, modern trends, consumerism & rights (Chapters 13–18)" },
  { name: "Business Environment & Law", ta: "வணிகச் சூழல் & சட்டங்கள்", desc: "LPG, Sale of Goods Act 1930 & Negotiable Instruments (Chapters 19–22)" },
  { name: "Entrepreneurship & Company Law", ta: "தொழில்முனைவு & நிறுமச் சட்டம்", desc: "Entrepreneurs, govt schemes, Companies Act & Secretary (Chapters 23–28)" },
];

const FAQS = [
  {
    q: "Does it support Tamil Medium PDFs, including scanned or older Tamil fonts?",
    a: "Yes. Our document pipeline detects scanned pages and legacy non-Unicode Tamil fonts (such as Bamini or TSCII) and automatically routes them through OCR fallback so your notes remain searchable and accurate.",
  },
  {
    q: "Are the generated questions guaranteed to appear in the public exam?",
    a: "No platform can guarantee exact public exam questions. We estimate question importance transparently using syllabus coverage, your uploaded material, and structured 1, 2, 3, and 5-mark patterns.",
  },
  {
    q: "How is student privacy handled for students under 18?",
    a: "Students under 18 require verifiable parental consent before personal data processing begins. We never display ads or run behavioural tracking on student accounts.",
  },
  {
    q: "Can I study in English while viewing explanations in Tamil (or vice versa)?",
    a: "Yes! You can set your preferred explanation language independently of your textbook's source language.",
  },
];

export default function LandingPage() {
  const [lang, setLang] = useState<"en" | "ta">("en");

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar lang={lang} onToggleLang={() => setLang(lang === "en" ? "ta" : "en")} />

      <main className="flex-1">
        {/* 1. Hero + Value Proposition + Motivational Messaging */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <Badge className="mb-4">
              {lang === "ta"
                ? "தமிழ்நாடு வகுப்பு 12 & போட்டித் தேர்வுகளுக்கான AI துணை"
                : "Built for TN State Board Class 12 & Beyond"}
            </Badge>
            <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
              {lang === "ta" ? (
                <span className="tamil-text">
                  உங்கள் பாடப்புத்தகங்களை{" "}
                  <span className="text-[var(--primary)]">தேர்வு வெற்றியாக</span> மாற்றுங்கள்
                </span>
              ) : (
                <>
                  Turn your own study PDFs into{" "}
                  <span className="text-[var(--primary)]">exam-ready mastery</span>
                </>
              )}
            </h1>
            <p className="mt-6 text-lg text-[var(--muted-foreground)]">
              {lang === "ta"
                ? "உங்கள் PDF குறிப்புகளை பதிவேற்றுங்கள். 1, 2, 3, 5 மதிப்பெண் வினாக்கள், அலகுத் தேர்வுகள், படிப்புத் திட்டம் மற்றும் AI வழிகாட்டியைத் தமிழிலும் ஆங்கிலத்திலும் பெறுங்கள்."
                : "Every top score starts with consistent daily practice. Upload your textbooks or handwritten notes to generate 1, 2, 3 & 5-mark questions, take timed unit tests, and track weak topics in Tamil and English."}
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <Link href="/register">
                <Button size="lg" className="gap-2">
                  {lang === "ta" ? "இலவச கணக்கு தொடங்குங்கள்" : "Start Studying Free"}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/login">
                <Button variant="outline" size="lg">
                  {lang === "ta" ? "உள்நுழைக" : "Student Sign In"}
                </Button>
              </Link>
            </div>
            <p className="mt-4 text-xs text-[var(--muted-foreground)]">
              Source-grounded answers with page references · No ads · DPDP-aware minor consent
            </p>
          </div>
        </section>

        {/* 2. How the Platform Works */}
        <section id="how-it-works" className="border-y border-[var(--border)] bg-[var(--muted)]/40 py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight">How AI Study Companion Works</h2>
              <p className="mt-2 text-[var(--muted-foreground)]">
                From raw textbook PDFs to measurable exam readiness in three structured steps.
              </p>
            </div>
            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {[
                {
                  step: "01",
                  icon: FileText,
                  title: "Upload Your Material",
                  desc: "Upload digital or scanned PDFs in Tamil or English. We extract chapters, run OCR fallback if needed, and index every page.",
                },
                {
                  step: "02",
                  icon: Sparkles,
                  title: "Generate Exam Questions",
                  desc: "Create 1, 2, 3 & 5-mark questions with marking points, examples, and exact source page citations.",
                },
                {
                  step: "03",
                  icon: Target,
                  title: "Test, Track & Revise",
                  desc: "Take timed unit exams, spot weak chapters automatically, and follow your personalized daily study planner.",
                },
              ].map((item) => (
                <Card key={item.step}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--accent)] text-[var(--accent-foreground)]">
                        <item.icon className="h-5 w-5" />
                      </span>
                      <span className="text-xs font-bold text-[var(--muted-foreground)]">
                        STEP {item.step}
                      </span>
                    </div>
                    <CardTitle className="mt-3">{item.title}</CardTitle>
                  </CardHeader>
                  <CardContent className="text-sm text-[var(--muted-foreground)]">
                    {item.desc}
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* 3. Core Pillar Sections: PDF Intelligence, Important Questions, Unit Exams, Study Tracking */}
        <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-2">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2 text-[var(--primary)]">
                  <FileText className="h-5 w-5" />
                  <span className="text-xs font-semibold uppercase tracking-wider">AI PDF Intelligence</span>
                </div>
                <CardTitle>Smart Extraction, OCR & Legacy Tamil Font Detection</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-[var(--muted-foreground)]">
                <p>
                  Detects scanned pages and legacy Tamil encodings (Bamini, TSCII) automatically, falling back to OCR so nothing is lost.
                </p>
                <p>
                  Organizes content into Units and Chapters that you can rename, merge, split, or reorder anytime.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center gap-2 text-[var(--primary)]">
                  <Brain className="h-5 w-5" />
                  <span className="text-xs font-semibold uppercase tracking-wider">Question Bank Engine</span>
                </div>
                <CardTitle>1, 2, 3 & 5-Mark Exam-Pattern Questions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-[var(--muted-foreground)]">
                <p>
                  Generate MCQs, True/False, Fill-in-the-blanks, Short Answers, Differences, Numericals, and 5-Mark Structured Essays.
                </p>
                <p>
                  Every question includes marking points, keywords, and the exact source document & page number.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center gap-2 text-[var(--primary)]">
                  <Clock className="h-5 w-5" />
                  <span className="text-xs font-semibold uppercase tracking-wider">Unit-Wise Examinations</span>
                </div>
                <CardTitle>Timed Tests with Server-Side Integrity</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-[var(--muted-foreground)]">
                <p>
                  Practice with answer autosave, mark-for-review, server-enforced timers, and instant objective scoring.
                </p>
                <p>
                  Answer keys never leave the server until you submit. Descriptive questions include marking schemes for self-assessment.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center gap-2 text-[var(--primary)]">
                  <BarChart3 className="h-5 w-5" />
                  <span className="text-xs font-semibold uppercase tracking-wider">Study Tracking & Analytics</span>
                </div>
                <CardTitle>Real Progress, Streaks & Weak Topic Alerts</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-[var(--muted-foreground)]">
                <p>
                  Track daily study goals, exam countdowns, subject-wise accuracy, and unit completion percentages.
                </p>
                <p>
                  Get transparent revision recommendations based on your actual quiz performance and study recency.
                </p>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* 4. Subject Support & Bilingual Support */}
        <section id="subjects" className="border-y border-[var(--border)] bg-[var(--muted)]/40 py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col items-start justify-between gap-4 md:flex-row md:items-end">
              <div>
                <h2 className="text-3xl font-bold tracking-tight">Class 12 Commerce Coverage</h2>
                <p className="mt-2 text-[var(--muted-foreground)]">
                  Dedicated exclusively to Tamil Nadu State Board Class 12 Commerce (வணிகவியல்) — all 28 chapters.
                </p>
              </div>
              <div className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm">
                <Languages className="h-4 w-4 text-[var(--primary)]" />
                <span>English & தமிழ் Medium Supported</span>
              </div>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {COMMERCE_UNITS.map((s) => (
                <Card key={s.name}>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle>{s.name}</CardTitle>
                    </div>
                    <Badge variant="outline" className="w-fit tamil-text">{s.ta}</Badge>
                  </CardHeader>
                  <CardContent className="text-sm text-[var(--muted-foreground)]">
                    {s.desc}
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Feature Comparison */}
        <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
          <h2 className="text-center text-3xl font-bold tracking-tight">
            Why Students Switch from Static Guides
          </h2>
          <div className="mt-8 overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--card)]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border)] bg-[var(--muted)]/50">
                <tr>
                  <th className="p-4 font-semibold">Capability</th>
                  <th className="p-4 font-semibold">Static Guides / PDFs</th>
                  <th className="p-4 font-semibold text-[var(--primary)]">AI Study Companion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {[
                  ["1, 2, 3 & 5-Mark Generation", "Fixed printed questions", "Unlimited from your own notes & chapters"],
                  ["Tamil + English Bilingual", "Separate books required", "Switch explanation language anytime"],
                  ["Unit-Wise Timed Exams", "Manual self-timing", "Server timer, autosave & instant objective scoring"],
                  ["Weak Topic Detection", "None", "Automatic accuracy & recency tracking"],
                  ["Source Page Citations", "Manual searching", "Every question links to document & page"],
                ].map(([cap, trad, asc]) => (
                  <tr key={cap}>
                    <td className="p-4 font-medium">{cap}</td>
                    <td className="p-4 text-[var(--muted-foreground)]">{trad}</td>
                    <td className="p-4 font-medium text-emerald-600 dark:text-emerald-400">
                      <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        {asc}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 6. FAQ */}
        <section id="faq" className="border-t border-[var(--border)] bg-[var(--muted)]/40 py-16">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-center text-3xl font-bold tracking-tight">Frequently Asked Questions</h2>
            <div className="mt-10 grid gap-4">
              {FAQS.map((item) => (
                <Card key={item.q}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">{item.q}</CardTitle>
                  </CardHeader>
                  <CardContent className="text-sm text-[var(--muted-foreground)]">
                    {item.a}
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="mt-12 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-8 text-center shadow-sm">
              <ShieldCheck className="mx-auto h-8 w-8 text-[var(--primary)]" />
              <h3 className="mt-3 text-xl font-bold">Ready to organize your exam preparation?</h3>
              <p className="mt-2 text-sm text-[var(--muted-foreground)]">
                Create your student profile in under two minutes and upload your first chapter PDF.
              </p>
              <div className="mt-6 flex justify-center gap-3">
                <Link href="/register">
                  <Button size="lg">Create Student Account</Button>
                </Link>
                <Link href="/login">
                  <Button variant="outline" size="lg">Sign In</Button>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 7. Footer */}
      <footer className="border-t border-[var(--border)] bg-[var(--card)] py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-xs text-[var(--muted-foreground)] sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 font-medium text-[var(--foreground)]">
            <BookOpenCheck className="h-4 w-4 text-[var(--primary)]" />
            <span>AI Study Companion</span>
          </div>
          <p>
            Built for Tamil Nadu Class 12 & lifelong learners · Zero ads · Privacy-first education
          </p>
          <div className="flex gap-4">
            <Link href="/login" className="hover:underline">Login</Link>
            <Link href="/register" className="hover:underline">Register</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
