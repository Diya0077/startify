"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Copy, ImageIcon, Loader2, Sparkles, Trash2 } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import { MediaUploader } from "@/components/media/media-uploader";
import { ConfirmAlertDialog } from "@/components/ui/confirm-alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

interface MediaItem {
  id: string;
  fileName: string;
  originalName: string;
  url: string;
  thumbnailUrl: string;
  category: string;
  size: number;
}

export default function GrowthHubPage() {
  const [feature, setFeature] = useState("website_copy");
  const [tone, setTone] = useState("professional");
  const [targetLanguage, setTargetLanguage] = useState("");
  const [prompt, setPrompt] = useState("");
  const [output, setOutput] = useState("");
  const [generating, setGenerating] = useState(false);

  const [assets, setAssets] = useState<MediaItem[]>([]);
  const [ikConfigured, setIkConfigured] = useState(false);
  const [deleteAssetId, setDeleteAssetId] = useState<string | null>(null);
  const [deletingAsset, setDeletingAsset] = useState(false);

  const loadAssets = useCallback(async () => {
    try {
      const res = await apiFetch<{ configured: boolean; items: MediaItem[] }>("/api/media");
      setAssets(res.items);
      setIkConfigured(res.configured);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadAssets();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadAssets]);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    setGenerating(true);
    try {
      const res = await apiFetch<{ text: string; usage: { totalTokens: number } }>(
        "/api/ai/generate",
        {
          method: "POST",
          body: JSON.stringify({
            feature,
            tone,
            prompt,
            ...(targetLanguage.trim() ? { targetLanguage: targetLanguage.trim() } : {}),
          }),
        }
      );
      setOutput(res.text);
      toast.success(`Generated (${res.usage.totalTokens} tokens)`);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "AI generation failed");
    } finally {
      setGenerating(false);
    }
  }

  function handleDeleteAsset(id: string) {
    setDeleteAssetId(id);
  }

  async function confirmDeleteAsset() {
    if (!deleteAssetId) return;
    setDeletingAsset(true);
    try {
      await apiFetch(`/api/media/${deleteAssetId}`, { method: "DELETE" });
      toast.success("Asset deleted");
      setDeleteAssetId(null);
      await loadAssets();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to delete asset");
    } finally {
      setDeletingAsset(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Growth Hub & Media Assets</h1>
        <p className="text-sm text-muted-foreground">
          On-demand Google Gemini business copywriting and ImageKit asset library.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-border/70">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-primary" /> Gemini AI Assistant
            </CardTitle>
            <CardDescription>
              Triggered strictly on demand. Available on Growth, Scale & Enterprise plans.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleGenerate} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Content Type</Label>
                  <Select value={feature} onValueChange={(v) => v && setFeature(v)}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="website_copy">Website Hero & About Copy</SelectItem>
                      <SelectItem value="business_description">Business Description</SelectItem>
                      <SelectItem value="service_description">Service Description</SelectItem>
                      <SelectItem value="social_caption">Social Media Caption</SelectItem>
                      <SelectItem value="whatsapp_draft">WhatsApp Customer Draft</SelectItem>
                      <SelectItem value="review_reply">Review Reply Suggestion</SelectItem>
                      <SelectItem value="translation">Translation</SelectItem>
                      <SelectItem value="marketing_suggestion">Marketing Ideas</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Tone</Label>
                  <Select value={tone} onValueChange={(v) => v && setTone(v)}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="professional">Professional</SelectItem>
                      <SelectItem value="warm">Warm</SelectItem>
                      <SelectItem value="luxury">Luxury</SelectItem>
                      <SelectItem value="concise">Concise</SelectItem>
                      <SelectItem value="persuasive">Persuasive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {feature === "translation" && (
                <div className="space-y-1">
                  <Label>Target Language</Label>
                  <Input
                    placeholder="e.g., Hindi, Bengali, Spanish"
                    value={targetLanguage}
                    onChange={(e) => setTargetLanguage(e.target.value)}
                  />
                </div>
              )}

              <div className="space-y-1">
                <Label>Brief / Context *</Label>
                <Textarea
                  rows={3}
                  required
                  placeholder="Describe your offer, seasonal festival discount, or customer message..."
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                />
              </div>

              <Button type="submit" disabled={generating}>
                {generating ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="mr-2 h-4 w-4" />
                )}
                Generate Copy
              </Button>
            </form>

            {output && (
              <div className="space-y-2 rounded-xl border border-primary/30 bg-primary/5 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-primary">Generated Suggestion</span>
                  <Button
                    type="button"
                    size="xs"
                    variant="ghost"
                    onClick={() => {
                      void navigator.clipboard.writeText(output);
                      toast.success("Copied to clipboard");
                    }}
                  >
                    <Copy className="mr-1 h-3 w-3" /> Copy
                  </Button>
                </div>
                <p className="whitespace-pre-wrap text-sm">{output}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/70">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <ImageIcon className="h-4 w-4 text-primary" /> Media Asset Library
              </CardTitle>
              <Badge variant="outline">{ikConfigured ? "ImageKit Ready" : "Setup Needed"}</Badge>
            </div>
            <CardDescription>
              Direct browser-to-ImageKit uploads scoped to your workspace folder.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <MediaUploader
              category="gallery"
              label="Upload gallery or website image"
              onUploaded={() => void loadAssets()}
            />

            {assets.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No uploaded assets yet.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {assets.map((asset) => (
                  <div key={asset.id} className="group relative overflow-hidden rounded-lg border border-border/70">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={asset.thumbnailUrl || asset.url}
                      alt={asset.originalName}
                      className="h-24 w-full object-cover"
                    />
                    <div className="flex items-center justify-between gap-1 p-1.5 text-[10px]">
                      <span className="truncate">{asset.originalName}</span>
                      <button
                        type="button"
                        onClick={() => void handleDeleteAsset(asset.id)}
                        className="text-destructive hover:opacity-80"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <ConfirmAlertDialog
        open={Boolean(deleteAssetId)}
        onOpenChange={(open) => {
          if (!open) setDeleteAssetId(null);
        }}
        title="Delete Media Asset?"
        description="Are you sure you want to delete this media asset from your library?"
        confirmLabel="Delete"
        loading={deletingAsset}
        onConfirm={confirmDeleteAsset}
      />
    </div>
  );
}
