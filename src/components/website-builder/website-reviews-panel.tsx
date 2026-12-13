"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Check, EyeOff, Loader2, MessageSquareReply, Star, Trash2 } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface DashboardReviewItem {
  id: string;
  authorName: string;
  authorRole?: string;
  rating: number;
  quote: string;
  status: "PENDING" | "APPROVED" | "HIDDEN";
  businessReply?: string;
  createdAt: string;
}

export function WebsiteReviewsPanel({ onCountChange }: { onCountChange?: (count: number) => void }) {
  const [reviews, setReviews] = useState<DashboardReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadReviews = useCallback(async () => {
    try {
      const res = await apiFetch<{ reviews: DashboardReviewItem[] }>("/api/website/reviews");
      setReviews(res.reviews ?? []);
      onCountChange?.(res.reviews?.length ?? 0);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to load reviews");
    } finally {
      setLoading(false);
    }
  }, [onCountChange]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadReviews();
    }, 0);
    return () => clearTimeout(t);
  }, [loadReviews]);

  async function updateReview(reviewId: string, payload: { status?: "APPROVED" | "HIDDEN"; businessReply?: string }) {
    setBusyId(reviewId);
    try {
      await apiFetch("/api/website/reviews", {
        method: "PATCH",
        body: JSON.stringify({ reviewId, ...payload }),
      });
      toast.success("Review updated");
      await loadReviews();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Could not update review");
    } finally {
      setBusyId(null);
    }
  }

  async function deleteReview(reviewId: string) {
    setBusyId(reviewId);
    try {
      await apiFetch(`/api/website/reviews?reviewId=${encodeURIComponent(reviewId)}`, {
        method: "DELETE",
      });
      toast.success("Review deleted");
      await loadReviews();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Could not delete review");
    } finally {
      setBusyId(null);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-6 text-xs text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading customer reviews...
      </div>
    );
  }

  if (reviews.length === 0) {
    return (
      <Card className="border-dashed border-border/70 p-6 text-center text-xs text-muted-foreground">
        No customer reviews submitted on your website yet. Visitors can submit reviews directly on your published site!
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {reviews.map((r) => (
        <Card key={r.id} className="border-border/70 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold">{r.authorName}</span>
                {r.authorRole && <span className="text-xs text-muted-foreground">({r.authorRole})</span>}
                <Badge variant={r.status === "APPROVED" ? "default" : "secondary"} className="text-[10px]">
                  {r.status}
                </Badge>
              </div>
              <div className="mt-1 flex items-center gap-1 text-amber-500">
                {Array.from({ length: r.rating }).map((_, idx) => (
                  <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                ))}
                <span className="ml-2 text-[11px] text-muted-foreground">
                  {new Date(r.createdAt).toLocaleDateString()}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {r.status !== "APPROVED" && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busyId === r.id}
                  onClick={() => void updateReview(r.id, { status: "APPROVED" })}
                >
                  <Check className="mr-1 h-3.5 w-3.5" /> Approve
                </Button>
              )}
              {r.status !== "HIDDEN" && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busyId === r.id}
                  onClick={() => void updateReview(r.id, { status: "HIDDEN" })}
                >
                  <EyeOff className="mr-1 h-3.5 w-3.5" /> Hide
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                disabled={busyId === r.id}
                onClick={() => void deleteReview(r.id)}
              >
                <Trash2 className="h-3.5 w-3.5 text-destructive" />
              </Button>
            </div>
          </div>

          <p className="text-sm leading-6">&ldquo;{r.quote}&rdquo;</p>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              value={replyDrafts[r.id] ?? r.businessReply ?? ""}
              onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [r.id]: e.target.value }))}
              placeholder="Write an owner reply..."
              className="h-8 text-xs"
            />
            <Button
              size="sm"
              variant="secondary"
              disabled={busyId === r.id}
              onClick={() =>
                void updateReview(r.id, { businessReply: replyDrafts[r.id] ?? r.businessReply ?? "" })
              }
            >
              <MessageSquareReply className="mr-1.5 h-3.5 w-3.5" /> Save Reply
            </Button>
          </div>
        </Card>
      ))}
    </div>
  );
}
