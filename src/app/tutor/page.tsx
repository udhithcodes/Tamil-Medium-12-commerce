"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Send } from "lucide-react";

interface ChatMessage {
  id: string;
  role: string;
  content: string;
  isGeneralKnowledge: boolean;
  sources?: Array<{ documentTitle: string; pageNumber: number }> | null;
}

export default function TutorPage() {
  const [subjects, setSubjects] = useState<Array<{ id: string; name: string }>>([]);
  const [subjectId, setSubjectId] = useState("");
  const [explanationLanguage, setExplanationLanguage] = useState("ENGLISH");
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [prompt, setPrompt] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    Promise.all([fetch("/api/subjects"), fetch("/api/tutor")])
      .then(async ([sRes, tRes]) => {
        const sData = await sRes.json();
        const tData = await tRes.json();
        setSubjects(sData.subjects ?? []);
        const conv = tData.conversations?.[0];
        if (conv) {
          setConversationId(conv.id);
          setMessages(conv.messages ?? []);
        }
      })
      .catch(() => {});
  }, []);

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!prompt.trim() || sending) return;
    const text = prompt;
    setPrompt("");
    setMessages((prev) => [
      ...prev,
      { id: `temp-${Date.now()}`, role: "user", content: text, isGeneralKnowledge: false },
    ]);
    setSending(true);
    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId,
          subjectId: subjectId || null,
          message: text,
          explanationLanguage,
        }),
      });
      const data = await res.json();
      if (res.ok && data.message) {
        setConversationId(data.conversationId);
        setMessages((prev) => [...prev, data.message]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: "assistant",
            content: data.error ?? "Failed to get response",
            isGeneralKnowledge: true,
          },
        ]);
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <AppShell
      title="AI Study Assistant"
      subtitle="Ask questions from your uploaded PDFs, request Tamil explanations, or prepare 5-mark answers"
    >
      <div className="mx-auto max-w-4xl space-y-4">
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle>Tutor Settings</CardTitle>
              <div className="flex gap-2">
                <Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className="w-44">
                  <option value="">All Subjects</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
                <Select
                  value={explanationLanguage}
                  onChange={(e) => setExplanationLanguage(e.target.value)}
                  className="w-40"
                >
                  <option value="ENGLISH">Explain in English</option>
                  <option value="TAMIL">Explain in தமிழ்</option>
                  <option value="BILINGUAL">Bilingual</option>
                </Select>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="max-h-[460px] space-y-3 overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--background)] p-4">
              {messages.length === 0 ? (
                <p className="text-sm text-[var(--muted-foreground)]">
                  Ask anything — e.g. &ldquo;Explain MBO in simple Tamil&rdquo; or &ldquo;Give me a 5-mark structure for SEBI functions&rdquo;.
                </p>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-xl p-3.5 text-sm ${
                      m.role === "user"
                        ? "ml-auto max-w-[85%] bg-[var(--primary)] text-white"
                        : "mr-auto max-w-[90%] border border-[var(--border)] bg-[var(--card)]"
                    }`}
                  >
                    {m.role === "assistant" && (
                      <div className="mb-1.5 flex flex-wrap gap-1.5">
                        <Badge variant={m.isGeneralKnowledge ? "warning" : "success"}>
                          {m.isGeneralKnowledge ? "General Knowledge" : "Source-Grounded"}
                        </Badge>
                        {Array.isArray(m.sources) &&
                          m.sources.slice(0, 2).map((s, idx) => (
                            <Badge key={idx} variant="outline">
                              {s.documentTitle} p.{s.pageNumber}
                            </Badge>
                          ))}
                      </div>
                    )}
                    <p className="whitespace-pre-wrap tamil-text">{m.content}</p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={sendMessage} className="flex gap-2">
              <Input
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Ask your AI Study Assistant..."
              />
              <Button type="submit" disabled={sending} className="gap-1.5">
                <Send className="h-4 w-4" />
                {sending ? "..." : "Ask"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
