"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Loader2, MessageSquarePlus, Star } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

interface PublicReviewItem {
  id: string;
  authorName: string;
  authorRole?: string;
  rating: number;
  quote: string;
  businessReply?: string;
  createdAt: string;
}

export function PublicReviewsSection({
  slug,
  accent,
  isPreview = false,
}: {
  slug: string;
  accent: string;
  isPreview?: boolean;
}) {
  const [reviews, setReviews] = useState<PublicReviewItem[]>([]);
  const [openForm, setOpenForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [authorName, setAuthorName] = useState("");
  const [authorRole, setAuthorRole] = useState("");
  const [rating, setRating] = useState(5);
  const [quote, setQuote] = useState("");

  useEffect(() => {
    if (isPreview || !slug) return;
    let active = true;
    apiFetch<{ reviews: PublicReviewItem[] }>(`/api/public/site/${slug}/reviews`)
      .then((res) => {
        if (active) setReviews(res.reviews ?? []);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [slug, isPreview]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isPreview) {
      toast.success("Preview mode: visitors can submit live reviews here.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<{ review: PublicReviewItem }>(
        `/api/public/site/${slug}/reviews`,
        {
          method: "POST",
          body: JSON.stringify({
            authorName,
            authorRole: authorRole || undefined,
            rating,
            quote,
          }),
        }
      );
      setReviews((prev) => [res.review, ...prev]);
      setAuthorName("");
      setAuthorRole("");
      setRating(5);
      setQuote("");
      setOpenForm(false);
      toast.success("Thank you! Your review has been submitted.");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Could not submit review");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mt-6 space-y-4">
      {reviews.length > 0 && (
        <div className="grid gap-4 @xl:grid-cols-2 @3xl:grid-cols-3">
          {reviews.map((r) => (
            <div key={r.id} className="rounded-2xl border border-border/70 bg-card p-5 shadow-sm">
              <div className="mb-2 flex items-center gap-1 text-amber-500">
                {Array.from({ length: r.rating }).map((_, idx) => (
                  <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                ))}
              </div>
              <p className="text-sm leading-6 opacity-90">&ldquo;{r.quote}&rdquo;</p>
              <div className="mt-3 text-xs font-semibold">
                {r.authorName}
                {r.authorRole && <span className="font-normal opacity-70"> • {r.authorRole}</span>}
              </div>
              {r.businessReply && (
                <div className="mt-3 rounded-xl border border-border/60 bg-muted/40 p-2.5 text-xs">
                  <span className="font-semibold">Owner reply: </span>
                  {r.businessReply}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-dashed border-border/70 bg-card/60 p-4">
        <div>
          <p className="text-sm font-semibold">Have you worked with us?</p>
          <p className="text-xs text-muted-foreground">
            Share your experience — your review appears on our page and in our dashboard.
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={() => setOpenForm((v) => !v)}
          style={{ backgroundColor: accent }}
          className="text-white"
        >
          <MessageSquarePlus className="mr-1.5 h-3.5 w-3.5" />
          {openForm ? "Close Form" : "Write a Review"}
        </Button>
      </div>

      {openForm && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="space-y-3 rounded-2xl border border-border/70 bg-card p-5 shadow-sm"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              required
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="Your name *"
            />
            <Input
              value={authorRole}
              onChange={(e) => setAuthorRole(e.target.value)}
              placeholder="Role or service (optional)"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">Rating:</span>
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                className="rounded p-1 hover:bg-muted"
                aria-label={`Rate ${star} stars`}
              >
                <Star
                  className={`h-4 w-4 ${
                    star <= rating ? "fill-amber-400 text-amber-400" : "text-muted-foreground"
                  }`}
                />
              </button>
            ))}
          </div>
          <Textarea
            required
            rows={3}
            value={quote}
            onChange={(e) => setQuote(e.target.value)}
            placeholder="Write your honest feedback..."
          />
          <Button type="submit" disabled={submitting} style={{ backgroundColor: accent }} className="text-white">
            {submitting && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
            Submit Review
          </Button>
        </form>
      )}
    </div>
  );
}
