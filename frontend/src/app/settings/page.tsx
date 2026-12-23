"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface UserMe {
  name: string;
  email: string;
  profile: {
    medium: string;
    preferredExplanationLang: string;
    dailyStudyGoalMins: number;
    isMinor: boolean;
  } | null;
  parentalConsent: {
    status: string;
    parentEmail: string;
  } | null;
}

export default function SettingsPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserMe | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => setUser(d.user ?? null));
  }, []);

  async function handleDeleteAccount() {
    if (
      !window.confirm(
        "Are you sure? This permanently deletes your account, uploaded PDFs, vector chunks, questions, and exam history."
      )
    ) {
      return;
    }
    setDeleting(true);
    const res = await fetch("/api/account", { method: "DELETE" });
    if (res.ok) {
      router.push("/");
      router.refresh();
    } else {
      setDeleting(false);
    }
  }

  return (
    <AppShell title="Settings & Privacy" subtitle="Manage your profile, parental consent, and data">
      <div className="max-w-2xl space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Student Profile</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p><strong>Name:</strong> {user?.name}</p>
            <p><strong>Email:</strong> {user?.email}</p>
            <p><strong>Medium:</strong> {user?.profile?.medium ?? "Not configured"}</p>
            <p>
              <strong>Explanation Language:</strong>{" "}
              {user?.profile?.preferredExplanationLang ?? "ENGLISH"}
            </p>
            <div className="pt-2">
              <Link href="/onboarding">
                <Button variant="outline" size="sm">Update Onboarding Preferences</Button>
              </Link>
            </div>
          </CardContent>
        </Card>

        {user?.profile?.isMinor && (
          <Card>
            <CardHeader>
              <CardTitle>Parental Consent & Child Privacy</CardTitle>
              <CardDescription>Zero ads and zero behavioural tracking enforced</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p>
                <strong>Parent Email:</strong> {user.parentalConsent?.parentEmail}
              </p>
              <p className="flex items-center gap-2">
                <strong>Consent Status:</strong>
                <Badge variant={user.parentalConsent?.status === "VERIFIED" ? "success" : "warning"}>
                  {user.parentalConsent?.status ?? "PENDING"}
                </Badge>
              </p>
            </CardContent>
          </Card>
        )}

        <Card className="border-rose-500/30">
          <CardHeader>
            <CardTitle className="text-rose-600">Delete Account & All Study Data</CardTitle>
            <CardDescription>
              Permanently removes your account, private PDFs, extracted pages, embeddings, questions, and quiz history.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="destructive" onClick={handleDeleteAccount} disabled={deleting}>
              {deleting ? "Deleting..." : "Permanently Delete Account"}
            </Button>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
