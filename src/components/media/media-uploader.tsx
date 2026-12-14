"use client";

import { useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Check, ImagePlus, Loader2, Search, Sparkles, Trash2, UploadCloud } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/api-client";
import {
  STOCK_IMAGE_CATEGORIES,
  UNSPLASH_STOCK_IMAGES,
} from "@/lib/constants/stock-images";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const MAX_SIZE_BYTES = 4 * 1024 * 1024;

export interface UploadedMediaResult {
  id: string;
  url: string;
  thumbnailUrl: string;
  fileName: string;
}

export function MediaUploader({
  category = "gallery",
  value,
  onUploaded,
  onRemove,
  label = "Upload image",
}: {
  category?: "logo" | "banners" | "services" | "gallery" | "staff" | "products";
  value?: string;
  onUploaded: (asset: UploadedMediaResult) => void;
  onRemove?: () => void;
  label?: string;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [sourceTab, setSourceTab] = useState<"upload" | "stock">("upload");
  const [stockCategory, setStockCategory] = useState<string>("All");
  const [stockQuery, setStockQuery] = useState("");
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);

  const filteredStock = useMemo(() => {
    const q = stockQuery.trim().toLowerCase();
    return UNSPLASH_STOCK_IMAGES.filter((img) => {
      const catOk = stockCategory === "All" || img.category === stockCategory;
      const qOk =
        !q || img.label.toLowerCase().includes(q) || img.category.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [stockCategory, stockQuery]);

  async function processFile(file: File) {
    if (!ALLOWED_TYPES.includes(file.type)) {
      toast.error("Only JPEG, PNG, WebP, and AVIF images are allowed.");
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      toast.error("File size exceeds 4 MB limit.");
      return;
    }

    setUploading(true);
    try {
      const auth = await apiFetch<{
        token: string;
        expire: number;
        signature: string;
        publicKey: string;
        urlEndpoint: string;
        folder: string;
      }>("/api/media/auth", {
        method: "POST",
        body: JSON.stringify({
          category,
          mimeType: file.type,
          fileSize: file.size,
        }),
      });

      if (!auth.publicKey || !auth.signature) {
        throw new ApiClientError(
          "IMAGEKIT_NOT_CONFIGURED",
          "ImageKit is not configured in .env. Use the Unsplash Stock tab or configure IMAGEKIT keys.",
          503
        );
      }

      const formData = new FormData();
      formData.append("file", file);
      formData.append("fileName", `${Date.now()}-${file.name}`);
      formData.append("publicKey", auth.publicKey);
      formData.append("signature", auth.signature);
      formData.append("expire", String(auth.expire));
      formData.append("token", auth.token);
      formData.append("folder", auth.folder);
      formData.append("useUniqueFileName", "true");

      const ikResponse = await fetch("https://upload.imagekit.io/api/v1/files/upload", {
        method: "POST",
        body: formData,
      });

      const ikPayload = (await ikResponse.json()) as {
        fileId?: string;
        name?: string;
        url?: string;
        thumbnailUrl?: string;
        width?: number;
        height?: number;
        message?: string;
      };

      if (!ikResponse.ok || !ikPayload.fileId || !ikPayload.url) {
        throw new Error(ikPayload.message || "ImageKit upload failed");
      }

      const registered = await apiFetch<{
        asset: { id: string; url: string; thumbnailUrl: string; fileName: string };
      }>("/api/media", {
        method: "POST",
        body: JSON.stringify({
          imageKitFileId: ikPayload.fileId,
          fileName: ikPayload.name || file.name,
          originalName: file.name,
          mimeType: file.type,
          size: file.size,
          width: ikPayload.width,
          height: ikPayload.height,
          url: ikPayload.url,
          thumbnailUrl: ikPayload.thumbnailUrl || ikPayload.url,
          folder: auth.folder,
          category,
        }),
      });

      onUploaded(registered.asset);
      toast.success("Image uploaded to ImageKit");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-2.5">
      {value && (
        <div className="relative overflow-hidden rounded-xl border border-border/70 bg-muted/30">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="Uploaded asset" className="h-36 w-full object-cover" />
          {onRemove && (
            <Button
              type="button"
              size="icon-xs"
              variant="destructive"
              className="absolute right-2 top-2"
              onClick={onRemove}
              aria-label="Remove image"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      )}

      {/* Source Switcher: ImageKit Upload vs Unsplash Stock */}
      <div className="flex items-center gap-1 rounded-lg border border-border/70 bg-muted/40 p-0.5 text-xs">
        <button
          type="button"
          onClick={() => setSourceTab("upload")}
          className={cn(
            "flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 font-medium transition",
            sourceTab === "upload"
              ? "bg-background text-foreground shadow-2xs"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <UploadCloud className="h-3.5 w-3.5" /> Upload (ImageKit)
        </button>
        <button
          type="button"
          onClick={() => setSourceTab("stock")}
          className={cn(
            "flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 font-medium transition",
            sourceTab === "stock"
              ? "bg-background text-foreground shadow-2xs"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Sparkles className="h-3.5 w-3.5 text-primary" /> Unsplash Stock
        </button>
      </div>

      {sourceTab === "upload" ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const dropped = e.dataTransfer.files[0];
            if (dropped) void processFile(dropped);
          }}
          onClick={() => inputRef.current?.click()}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed p-4 text-center transition",
            dragging
              ? "border-primary bg-primary/10"
              : "border-border/80 bg-muted/20 hover:border-primary/60 hover:bg-muted/40"
          )}
        >
          <input
            ref={inputRef}
            type="file"
            accept={ALLOWED_TYPES.join(",")}
            className="hidden"
            onChange={(e) => {
              const chosen = e.target.files?.[0];
              if (chosen) void processFile(chosen);
              e.target.value = "";
            }}
          />
          {uploading ? (
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
          ) : value ? (
            <ImagePlus className="h-5 w-5 text-muted-foreground" />
          ) : (
            <UploadCloud className="h-5 w-5 text-muted-foreground" />
          )}
          <span className="text-xs font-medium">
            {uploading ? "Uploading directly to ImageKit..." : label}
          </span>
          <span className="text-[11px] text-muted-foreground">
            Drag & drop or click (JPEG, PNG, WebP, AVIF up to 5 MB)
          </span>
        </div>
      ) : (
        <div className="space-y-2.5 rounded-xl border border-border/70 bg-muted/20 p-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Search Unsplash stock photos..."
              value={stockQuery}
              onChange={(e) => setStockQuery(e.target.value)}
              className="h-8 pl-8 text-xs"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {STOCK_IMAGE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setStockCategory(cat)}
                className={cn(
                  "rounded-full px-2 py-0.5 text-[10px] font-medium transition",
                  stockCategory === cat
                    ? "bg-primary text-primary-foreground"
                    : "bg-background text-muted-foreground hover:text-foreground border border-border/60"
                )}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid max-h-48 grid-cols-3 gap-2 overflow-y-auto pr-1">
            {filteredStock.map((img) => {
              const selected = value === img.url;
              return (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => {
                    onUploaded({
                      id: img.id,
                      url: img.url,
                      thumbnailUrl: img.url,
                      fileName: img.label,
                    });
                    toast.success(`Selected "${img.label}"`);
                  }}
                  className={cn(
                    "group relative aspect-[16/10] overflow-hidden rounded-lg border text-left transition",
                    selected
                      ? "border-primary ring-2 ring-primary/40"
                      : "border-border/70 hover:border-primary/60"
                  )}
                  title={img.label}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.url}
                    alt={img.label}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />
                  <span className="absolute bottom-1 left-1.5 right-1.5 truncate text-[9px] font-medium text-white">
                    {img.label}
                  </span>
                  {selected && (
                    <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-white">
                      <Check className="h-2.5 w-2.5" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
