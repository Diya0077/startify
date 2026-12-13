"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { CheckCircle2, Loader2 } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

function AcceptInviteContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token") ?? "";
  const [loading, setLoading] = useState(false);

  async function handleAccept() {
    setLoading(true);
    try {
      await apiFetch("/api/team/accept", {
        method: "POST",
        body: JSON.stringify({ token }),
      });
      const me = await apiFetch<{ user: { id: string } }>("/api/auth/me");
      toast.success("Invitation accepted!");
      router.push(`/u/${me.user.id}/dashboard`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to accept invite");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <Card className="w-full max-w-md border-border/70 bg-background/90 shadow-xl">
        <CardHeader>
          <CardTitle>Workspace Team Invitation</CardTitle>
          <CardDescription>Join the Startify workspace you were invited to.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!token ? (
            <p className="text-sm text-destructive">Missing invitation token.</p>
          ) : (
            <Button onClick={handleAccept} className="w-full" disabled={loading}>
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
              Accept & Open Workspace
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function AcceptInvitePage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Loading invitation...</div>}>
      <AcceptInviteContent />
    </Suspense>
  );
}
