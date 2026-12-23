"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { Upload, RefreshCw, Trash2, ExternalLink, Edit3, ChevronDown, ChevronRight, ListChecks } from "lucide-react";

interface DocItem {
  id: string;
  title: string;
  originalFileName: string;
  status: string;
  errorMessage: string | null;
  pageCount: number;
  detectedLanguage: string | null;
  hasLegacyTamilFont: boolean;
  ocrPagesCount: number;
  subject: { id: string; name: string };
  _count: { chunks: number; chapters: number };
}

interface SubjectOption {
  id: string;
  name: string;
}

interface ChunkPreview {
  id: string;
  pageNumber: number;
  chunkIndex: number;
  tokenCount: number;
  content: string;
}

interface ChapterItem {
  id: string;
  chapterNumber: number;
  title: string;
  startPage: number | null;
  endPage: number | null;
  _count?: { chunks: number };
  chunks?: ChunkPreview[];
}

const PROCESSING_STATUSES = new Set([
  "QUEUED",
  "EXTRACTING",
  "OCR_FALLBACK",
  "CHUNKING",
  "EMBEDDING",
]);

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<DocItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [subjectId, setSubjectId] = useState("");
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedDocChapters, setSelectedDocChapters] = useState<{
    docId: string;
    docTitle: string;
    chapters: ChapterItem[];
  } | null>(null);
  const [expandedChapterId, setExpandedChapterId] = useState<string | null>(null);
  const [renameTitle, setRenameTitle] = useState("");
  const [extractingId, setExtractingId] = useState<string | null>(null);
  const [extractMsg, setExtractMsg] = useState<string | null>(null);

  async function handleExtractQuestions(docId: string) {
    setExtractingId(docId);
    setExtractMsg(null);
    try {
      const res = await fetch(`/api/documents/${docId}/extract-questions`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setExtractMsg(`Extraction failed: ${data.error ?? "Unknown error"}`);
      } else {
        setExtractMsg(
          `Extracted ${data.inserted} questions (1M: ${data.byCategory.ONE_MARK}, 2M: ${data.byCategory.TWO_MARK}, 3M: ${data.byCategory.THREE_MARK}, 5M: ${data.byCategory.FIVE_MARK}). Open Questions & AI Tools to browse them separately!`
        );
      }
    } finally {
      setExtractingId(null);
    }
  }

  async function loadAll() {
    const [docsRes, subjRes] = await Promise.all([
      fetch("/api/documents"),
      fetch("/api/subjects"),
    ]);
    const docsData = await docsRes.json();
    const subjData = await subjRes.json();
    setDocuments(docsData.documents ?? []);
    const subs: SubjectOption[] = subjData.subjects ?? [];
    setSubjects(subs);
    if (!subjectId && subs[0]) setSubjectId(subs[0].id);
  }

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-poll while any document is processing
  useEffect(() => {
    const hasActive = documents.some((d) => PROCESSING_STATUSES.has(d.status));
    if (!hasActive) return;
    const timer = setInterval(() => {
      void loadAll();
    }, 3000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documents]);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file || !subjectId) return;
    setError(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("subjectId", subjectId);
      if (title) fd.append("title", title);

      const res = await fetch("/api/documents", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Upload failed");
        return;
      }
      setFile(null);
      setTitle("");
      await loadAll();
    } catch {
      setError("Network error during upload");
    } finally {
      setUploading(false);
    }
  }

  async function handleRetry(id: string) {
    await fetch(`/api/documents/${id}/retry`, { method: "POST" });
    await loadAll();
  }

  async function handleDelete(id: string) {
    await fetch(`/api/documents/${id}`, { method: "DELETE" });
    if (selectedDocChapters?.docId === id) setSelectedDocChapters(null);
    await loadAll();
  }

  async function openChapters(id: string) {
    const res = await fetch(`/api/documents/${id}`);
    const data = await res.json();
    if (res.ok && data.document) {
      setSelectedDocChapters({
        docId: id,
        docTitle: data.document.title,
        chapters: data.document.chapters ?? [],
      });
      setExpandedChapterId(data.document.chapters?.[0]?.id ?? null);
    }
  }

  async function handleRenameChapter(chapterId: string) {
    if (!renameTitle.trim()) return;
    await fetch("/api/chapters/manage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "rename", chapterId, title: renameTitle }),
    });
    const nextTitle = renameTitle;
    setRenameTitle("");
    if (selectedDocChapters) {
      setSelectedDocChapters({
        ...selectedDocChapters,
        chapters: selectedDocChapters.chapters.map((c) =>
          c.id === chapterId ? { ...c, title: nextTitle } : c
        ),
      });
    }
  }

  async function openPreview(id: string) {
    const res = await fetch(`/api/documents/${id}`);
    const data = await res.json();
    if (data.signedUrl) {
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    }
  }

  return (
    <AppShell
      title="PDF Library & Document Intelligence"
      subtitle="Upload study PDFs, monitor OCR & chunking status, and manage detected chapters"
    >
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Upload Study Material (PDF)</CardTitle>
            <CardDescription>
              Digital, scanned, and legacy Tamil (Bamini) PDFs are extracted page-by-page, decoded to Unicode Tamil, split into chapters, and chunked for RAG.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {error && (
              <div className="mb-3 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-600">
                {error}
              </div>
            )}
            <form onSubmit={handleUpload} className="grid gap-3 sm:grid-cols-4">
              <Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
              <Input
                placeholder="Document title (optional)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <Input
                type="file"
                accept="application/pdf"
                required
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
              <Button type="submit" disabled={uploading} className="gap-2">
                <Upload className="h-4 w-4" />
                {uploading ? "Uploading..." : "Upload & Process"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {selectedDocChapters && (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle>
                    Detected Chapters ({selectedDocChapters.chapters.length}) — {selectedDocChapters.docTitle}
                  </CardTitle>
                  <CardDescription>
                    Click any chapter to inspect its extracted Unicode chunks, or rename it below.
                  </CardDescription>
                </div>
                <Button size="sm" variant="ghost" onClick={() => setSelectedDocChapters(null)}>
                  Close
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-2">
                <Input
                  placeholder="Type a new chapter title, then click Apply Rename on a chapter..."
                  value={renameTitle}
                  onChange={(e) => setRenameTitle(e.target.value)}
                />
              </div>

              {selectedDocChapters.chapters.length === 0 ? (
                <p className="text-sm text-[var(--muted-foreground)]">
                  No chapters detected yet. Click &ldquo;Process Now&rdquo; on the document if it is still queued.
                </p>
              ) : (
                <div className="space-y-2">
                  {selectedDocChapters.chapters.map((ch) => {
                    const expanded = expandedChapterId === ch.id;
                    return (
                      <div
                        key={ch.id}
                        className="rounded-lg border border-[var(--border)] bg-[var(--card)]"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedChapterId(expanded ? null : ch.id)
                            }
                            className="flex flex-1 items-center gap-2 text-left cursor-pointer"
                          >
                            {expanded ? (
                              <ChevronDown className="h-4 w-4 shrink-0 text-[var(--primary)]" />
                            ) : (
                              <ChevronRight className="h-4 w-4 shrink-0 text-[var(--muted-foreground)]" />
                            )}
                            <span className="font-semibold">Ch {ch.chapterNumber}:</span>
                            <span className="tamil-text font-medium">{ch.title}</span>
                            <Badge variant="outline">
                              Pages {ch.startPage ?? 1}–{ch.endPage ?? 1}
                            </Badge>
                            {ch._count && (
                              <Badge variant="default">
                                {ch._count.chunks} chunks
                              </Badge>
                            )}
                          </button>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Link href={`/questions?documentId=${selectedDocChapters.docId}&chapterId=${ch.id}&category=ONE_MARK`}>
                              <Button size="sm" variant="outline">1M MCQs</Button>
                            </Link>
                            <Link href={`/questions?documentId=${selectedDocChapters.docId}&chapterId=${ch.id}&category=TWO_MARK`}>
                              <Button size="sm" variant="outline">2M</Button>
                            </Link>
                            <Link href={`/questions?documentId=${selectedDocChapters.docId}&chapterId=${ch.id}&category=THREE_MARK`}>
                              <Button size="sm" variant="outline">3M</Button>
                            </Link>
                            <Link href={`/questions?documentId=${selectedDocChapters.docId}&chapterId=${ch.id}&category=FIVE_MARK`}>
                              <Button size="sm" variant="outline">5M</Button>
                            </Link>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleRenameChapter(ch.id)}
                              disabled={!renameTitle.trim()}
                              className="gap-1.5"
                            >
                              <Edit3 className="h-3.5 w-3.5" /> Rename
                            </Button>
                          </div>
                        </div>

                        {expanded && (ch.chunks?.length ?? 0) > 0 && (
                          <div className="space-y-2 border-t border-[var(--border)] bg-[var(--muted)]/30 p-3">
                            {ch.chunks!.map((chunk) => (
                              <div
                                key={chunk.id}
                                className="rounded-md border border-[var(--border)] bg-[var(--card)] p-3 text-xs space-y-1"
                              >
                                <div className="flex items-center justify-between text-[var(--muted-foreground)]">
                                  <span>
                                    Chunk #{chunk.chunkIndex + 1} · Page {chunk.pageNumber}
                                  </span>
                                  <span>~{chunk.tokenCount} tokens</span>
                                </div>
                                <p className="tamil-text whitespace-pre-wrap leading-relaxed text-[var(--foreground)]">
                                  {chunk.content}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {extractMsg && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm text-emerald-700 dark:text-emerald-400">
            {extractMsg}
          </div>
        )}

        <div className="grid gap-4">
          {documents.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-sm text-[var(--muted-foreground)]">
                No PDFs uploaded yet. Upload your first chapter above to start generating questions.
              </CardContent>
            </Card>
          ) : (
            documents.map((doc) => (
              <Card key={doc.id}>
                <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{doc.title}</span>
                      <Badge
                        variant={
                          doc.status === "READY"
                            ? "success"
                            : doc.status === "FAILED"
                              ? "danger"
                              : "warning"
                        }
                      >
                        {doc.status}
                      </Badge>
                      {doc.detectedLanguage && (
                        <Badge variant="outline">{doc.detectedLanguage}</Badge>
                      )}
                      {doc.hasLegacyTamilFont && (
                        <Badge variant="warning">Bamini Tamil Decoded</Badge>
                      )}
                    </div>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      {doc.subject.name} · {doc.pageCount} pages · {doc._count.chunks} chunks · {doc._count.chapters} chapters
                    </p>
                    {doc.errorMessage && (
                      <p className="text-xs text-rose-600">{doc.errorMessage}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {doc.status === "READY" && (
                      <Button
                        size="sm"
                        onClick={() => handleExtractQuestions(doc.id)}
                        disabled={extractingId === doc.id}
                        className="gap-1.5"
                      >
                        <ListChecks className="h-3.5 w-3.5" />
                        {extractingId === doc.id ? "Extracting..." : "Extract 1/2/3/5M Questions"}
                      </Button>
                    )}
                    <Button size="sm" variant="outline" onClick={() => openChapters(doc.id)}>
                      Chapters & Chunks
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => openPreview(doc.id)} className="gap-1">
                      <ExternalLink className="h-3.5 w-3.5" /> Preview
                    </Button>
                    {(doc.status === "FAILED" || doc.status === "QUEUED") && (
                      <Button size="sm" variant="outline" onClick={() => handleRetry(doc.id)} className="gap-1">
                        <RefreshCw className="h-3.5 w-3.5" />{" "}
                        {doc.status === "QUEUED" ? "Process Now" : "Retry"}
                      </Button>
                    )}
                    <Button size="sm" variant="destructive" onClick={() => handleDelete(doc.id)} className="gap-1">
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
