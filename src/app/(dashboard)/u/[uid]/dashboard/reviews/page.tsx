"use client";

import { useCallback, useEffect, useState } from "react";
import { Star } from "lucide-react";
import { apiFetch } from "@/lib/api-client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { WebsiteReviewsPanel } from "@/components/website-builder/website-reviews-panel";

interface ReviewSummaryItem {
  rating: number;
  status: "PENDING" | "APPROVED" | "HIDDEN";
}

export default function BusinessReviewsPage() {
  const [summary, setSummary] = useState({ total: 0, approved: 0, hidden: 0, avgRating: 0 });

  const refreshSummary = useCallback(async () => {
    try {
      const res = await apiFetch<{ reviews: ReviewSummaryItem[] }>("/api/website/reviews");
      const list = res.reviews ?? [];
      const total = list.length;
      const approved = list.filter((r) => r.status === "APPROVED").length;
      const hidden = list.filter((r) => r.status === "HIDDEN").length;
      const avgRating =
        total > 0 ? Number((list.reduce((acc, r) => acc + r.rating, 0) / total).toFixed(1)) : 0;
      setSummary({ total, approved, hidden, avgRating });
    } catch {
      // handled by panel
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      void refreshSummary();
    }, 0);
    return () => clearTimeout(t);
  }, [refreshSummary]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Customer Website Reviews</h1>
        <p className="text-sm text-muted-foreground">
          View, approve, hide, and reply to reviews submitted by visitors on your public business website.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-border/70">
          <CardHeader className="pb-2">
            <CardDescription>Total Reviews</CardDescription>
            <CardTitle className="text-2xl">{summary.total}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-border/70">
          <CardHeader className="pb-2">
            <CardDescription>Average Rating</CardDescription>
            <CardTitle className="flex items-center gap-1.5 text-2xl">
              {summary.avgRating || "—"}
              <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-border/70">
          <CardHeader className="pb-2">
            <CardDescription>Published on Site</CardDescription>
            <CardTitle className="text-2xl text-emerald-600">{summary.approved}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-border/70">
          <CardHeader className="pb-2">
            <CardDescription>Hidden</CardDescription>
            <CardTitle className="text-2xl text-muted-foreground">{summary.hidden}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card className="border-border/70">
        <CardHeader>
          <CardTitle className="text-base">All Submitted Reviews</CardTitle>
          <CardDescription>
            Customer reviews appear live on your storefront once approved. You can post an owner reply at any time.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <WebsiteReviewsPanel onCountChange={() => void refreshSummary()} />
        </CardContent>
      </Card>
    </div>
  );
}
