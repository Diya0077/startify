"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import toast from "react-hot-toast";
import { Crown, Loader2, Sparkles, Wand2 } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import type { LayoutTree } from "@/lib/constants/elementor-tree";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

const QUICK_PROMPTS = [
  "Make the hero section more professional with stronger value proposition.",
  "Add a pricing table section with 2 plans after services.",
  "Add a testimonial and FAQ section for customer trust.",
  "Add an online payment and booking call-to-action section.",
];

export function AiWebsiteBuilderDialog({
  open,
  onOpenChange,
  currentTree,
  onApplyLayoutTree,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentTree: LayoutTree;
  onApplyLayoutTree: (nextTree: LayoutTree) => void;
}) {
  const params = useParams<{ uid?: string }>();
  const uid = params?.uid;
  const [mode, setMode] = useState<"generate" | "edit">("edit");
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [upgradeRequired, setUpgradeRequired] = useState(false);

  async function handleRun(e: React.FormEvent) {
    e.preventDefault();
    if (prompt.trim().length < 5) {
      toast.error("Please describe what you want Gemini to build or edit.");
      return;
    }
    setLoading(true);
    setUpgradeRequired(false);
    try {
      const res = await apiFetch<{ layoutTree: LayoutTree }>("/api/website/ai-builder", {
        method: "POST",
        body: JSON.stringify({
          mode,
          prompt: prompt.trim(),
          currentLayoutTree: mode === "edit" ? currentTree : undefined,
        }),
      });
      onApplyLayoutTree(res.layoutTree);
      toast.success("Gemini updated your editable page schema!");
      setPrompt("");
      onOpenChange(false);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 403) {
        setUpgradeRequired(true);
      } else {
        toast.error(err instanceof ApiClientError ? err.message : "AI generation failed");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
              AI Website Architect (Pro)
          </DialogTitle>
        </DialogHeader>

        {upgradeRequired ? (
          <div className="space-y-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-5 text-sm">
            <div className="flex items-center gap-2 font-bold text-amber-600 dark:text-amber-400">
              <Crown className="h-5 w-5" /> Pro Plan Required
            </div>
            <p className="text-xs leading-6 text-muted-foreground">
              The AI Website Builder is available on Growth, Scale, and Enterprise plans.
              Upgrade your subscription to generate and edit complete Elementor schemas with AI.
            </p>
            {uid && (
              <Link href={`/u/${uid}/dashboard/settings?tab=billing`} onClick={() => onOpenChange(false)}>
                <Button size="sm">Upgrade to Pro Plan</Button>
              </Link>
            )}
          </div>
        ) : (
          <form onSubmit={(e) => void handleRun(e)} className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={mode === "edit" ? "default" : "outline"}
                size="sm"
                onClick={() => setMode("edit")}
              >
                Edit Current Page
              </Button>
              <Button
                type="button"
                variant={mode === "generate" ? "default" : "outline"}
                size="sm"
                onClick={() => setMode("generate")}
              >
                Generate Full Website
              </Button>
            </div>

            <Textarea
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={
                mode === "generate"
                  ? "Describe your business, services, tone, and sections..."
                  : "Describe what to change or add (e.g. Add a pricing section after services)..."
              }
            />

            <div className="flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setPrompt(q)}
                  className="rounded-full border border-border/70 bg-muted/40 px-2.5 py-1 text-[11px] hover:bg-muted"
                >
                  {q}
                </button>
              ))}
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <Wand2 className="mr-1.5 h-4 w-4" />
                )}
                {mode === "generate" ? "Generate Layout" : "Apply AI Edit"}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
