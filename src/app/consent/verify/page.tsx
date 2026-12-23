"use client";

import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Navbar } from "@/components/navbar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

function ConsentVerifyForm() {
  const params = useSearchParams();
  const [token, setToken] = useState(params.get("token") ?? "");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleAction(action: "VERIFY" | "REJECT") {
    setError(null);
    const res = await fetch("/api/consent/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, action }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Verification failed");
      return;
    }
    setStatus(data.status);
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>Parental Consent Verification</CardTitle>
        <CardDescription>
          Confirm or decline educational data processing for your child&apos;s student account.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-600">
            {error}
          </div>
        )}
        {status ? (
          <div className="space-y-4">
            <p className="text-sm font-medium">
              Consent status updated to: <strong>{status}</strong>
            </p>
            <Link href="/dashboard">
              <Button className="w-full">Go to Dashboard</Button>
            </Link>
          </div>
        ) : (
          <>
            <Input
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Verification token"
            />
            <div className="flex gap-3">
              <Button className="flex-1" onClick={() => handleAction("VERIFY")}>
                Approve Consent
              </Button>
              <Button
                variant="destructive"
                className="flex-1"
                onClick={() => handleAction("REJECT")}
              >
                Decline
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export default function ConsentVerifyPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <Suspense fallback={<div className="text-sm">Loading...</div>}>
          <ConsentVerifyForm />
        </Suspense>
      </main>
    </div>
  );
}
