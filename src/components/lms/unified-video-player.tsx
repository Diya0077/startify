"use client";

import { useState } from "react";
import { AlertTriangle, ExternalLink, ShieldAlert, Video } from "lucide-react";
import type { VideoProvider } from "@/server/models/lms.model";

export interface EmbedConfigPayload {
  provider: VideoProvider;
  mode: "IFRAME" | "VIDEO" | "NONE";
  embedUrl: string | null;
  allowlistDomain?: string;
  posterUrl?: string;
  aspectRatio?: "16:9";
  controls?: boolean;
  warning?: string;
  error?: string;
}

const CLIENT_ALLOWED_IFRAME_HOSTS = new Set([
  "www.youtube-nocookie.com",
  "www.youtube.com",
  "player.vimeo.com",
  "drive.google.com",
  "docs.google.com",
]);

function isTrustedIframeSrc(rawUrl: string | null): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" && CLIENT_ALLOWED_IFRAME_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function isSafeHttpsVideoSrc(rawUrl: string | null): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function extractYouTubeVideoAndPlaylistIds(rawUrl: string): {
  videoId: string | null;
  playlistId: string | null;
} {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase();
    const isYouTube =
      host === "youtu.be" ||
      host.endsWith("youtube.com") ||
      host.endsWith("youtube-nocookie.com");
    if (!isYouTube) return { videoId: null, playlistId: null };

    const rawList = parsed.searchParams.get("list");
    const playlistId = rawList && /^[A-Za-z0-9_-]{10,80}$/.test(rawList) ? rawList : null;

    if (host === "youtu.be") {
      const id = parsed.pathname.split("/").filter(Boolean)[0] ?? null;
      return { videoId: id && /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : null, playlistId };
    }

    const vParam = parsed.searchParams.get("v");
    if (vParam && /^[A-Za-z0-9_-]{6,20}$/.test(vParam)) {
      return { videoId: vParam, playlistId };
    }

    const parts = parsed.pathname.split("/").filter(Boolean);
    if ((parts[0] === "embed" || parts[0] === "shorts" || parts[0] === "live") && parts[1]) {
      if (parts[1] === "videoseries") {
        return { videoId: null, playlistId };
      }
      return {
        videoId: /^[A-Za-z0-9_-]{6,20}$/.test(parts[1]) ? parts[1] : null,
        playlistId,
      };
    }

    return { videoId: null, playlistId };
  } catch {
    return { videoId: null, playlistId: null };
  }
}

export function deriveFallbackEmbedConfig(
  provider: VideoProvider,
  rawUrl?: string,
  privacyHash?: string
): EmbedConfigPayload {
  if (!rawUrl || provider === "NONE") {
    return { provider: "NONE", mode: "NONE", embedUrl: null };
  }
  try {
    const parsed = new URL(rawUrl);
    if (provider === "YOUTUBE") {
      const { videoId, playlistId } = extractYouTubeVideoAndPlaylistIds(rawUrl);
      if (videoId) {
        return {
          provider: "YOUTUBE",
          mode: "IFRAME",
          embedUrl: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?rel=0&playsinline=1&modestbranding=1`,
        };
      }
      if (playlistId) {
        return {
          provider: "YOUTUBE",
          mode: "IFRAME",
          embedUrl: `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(playlistId)}&rel=0&playsinline=1`,
        };
      }
      return { provider: "YOUTUBE", mode: "NONE", embedUrl: null, error: "Invalid YouTube URL." };
    }
    if (provider === "VIMEO") {
      const segments = parsed.pathname.split("/").filter(Boolean);
      const id = segments.find((s) => /^\d+$/.test(s));
      const hash =
        privacyHash || parsed.searchParams.get("h") || (id && segments[segments.indexOf(id) + 1]);
      return id
        ? {
            provider: "VIMEO",
            mode: "IFRAME",
            embedUrl: hash
              ? `https://player.vimeo.com/video/${encodeURIComponent(id)}?h=${encodeURIComponent(hash)}`
              : `https://player.vimeo.com/video/${encodeURIComponent(id)}`,
          }
        : { provider: "VIMEO", mode: "NONE", embedUrl: null, error: "Invalid Vimeo URL." };
    }
    if (provider === "GOOGLE_DRIVE") {
      const docsMatch = /^\/(document|presentation|spreadsheets)\/d\/([A-Za-z0-9_-]{10,120})/.exec(
        parsed.pathname
      );
      if (parsed.hostname.toLowerCase() === "docs.google.com" && docsMatch) {
        return {
          provider: "GOOGLE_DRIVE",
          mode: "IFRAME",
          embedUrl: `https://docs.google.com/${docsMatch[1]}/d/${encodeURIComponent(docsMatch[2])}/preview`,
        };
      }
      const match = /\/file\/d\/([A-Za-z0-9_-]{10,120})/.exec(parsed.pathname);
      const id = match?.[1] || parsed.searchParams.get("id");
      return id
        ? {
            provider: "GOOGLE_DRIVE",
            mode: "IFRAME",
            embedUrl: `https://drive.google.com/file/d/${encodeURIComponent(id)}/preview`,
          }
        : { provider: "GOOGLE_DRIVE", mode: "NONE", embedUrl: null, error: "Invalid Google Drive link." };
    }
    if (provider === "DROPBOX") {
      const copy = new URL(parsed.toString());
      copy.searchParams.delete("dl");
      copy.searchParams.set("raw", "1");
      return {
        provider: "DROPBOX",
        mode: "VIDEO",
        embedUrl: copy.toString(),
      };
    }
    if (provider === "IMAGEKIT" || provider === "MP4") {
      return {
        provider,
        mode: "VIDEO",
        embedUrl: parsed.toString(),
      };
    }
  } catch {
    return { provider, mode: "NONE", embedUrl: null, error: "Invalid video URL." };
  }
  return { provider, mode: "NONE", embedUrl: null, error: "Unsupported video provider." };
}

function buildFinalIframeUrl(rawEmbedUrl: string, provider: VideoProvider, autoPlay: boolean): string {
  if (provider !== "YOUTUBE") return rawEmbedUrl;
  try {
    const parsed = new URL(rawEmbedUrl);
    if (!parsed.searchParams.has("playsinline")) parsed.searchParams.set("playsinline", "1");
    if (!parsed.searchParams.has("rel")) parsed.searchParams.set("rel", "0");
    if (!parsed.searchParams.has("modestbranding")) parsed.searchParams.set("modestbranding", "1");
    if (autoPlay && !parsed.searchParams.has("autoplay")) parsed.searchParams.set("autoplay", "1");
    return parsed.toString();
  } catch {
    return rawEmbedUrl;
  }
}

function VideoErrorCard({
  title,
  message,
  externalUrl,
  provider,
}: {
  title: string;
  message: string;
  externalUrl?: string;
  provider: VideoProvider;
}) {
  return (
    <div className="flex aspect-video w-full flex-col items-center justify-center rounded-2xl bg-slate-900 px-6 text-center text-slate-200">
      <ShieldAlert className="mb-3 h-10 w-10 text-amber-400" />
      <p className="text-sm font-semibold">{title}</p>
      <p className="mt-1.5 max-w-md text-xs text-slate-400">{message}</p>
      {externalUrl && isSafeHttpsVideoSrc(externalUrl) && (
        <a
          href={externalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-blue-400 transition hover:bg-slate-700"
        >
          {provider === "YOUTUBE" ? "Open on YouTube" : "Open external link"}
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      )}
    </div>
  );
}

export function UnifiedVideoPlayer({
  title,
  provider,
  videoUrl,
  embedConfig,
  availabilityStatus,
  autoPlay = false,
}: {
  title: string;
  provider: VideoProvider;
  videoUrl?: string;
  embedConfig?: EmbedConfigPayload;
  availabilityStatus?: string;
  autoPlay?: boolean;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const resolved = embedConfig ?? deriveFallbackEmbedConfig(provider, videoUrl);

  if (
    availabilityStatus === "DELETED" ||
    availabilityStatus === "PRIVATE" ||
    availabilityStatus === "UNAVAILABLE" ||
    availabilityStatus === "RESTRICTED"
  ) {
    const statusLabel = availabilityStatus.toLowerCase();
    const detail =
      availabilityStatus === "PRIVATE"
        ? "This external video is set to private by the instructor."
        : availabilityStatus === "RESTRICTED"
          ? "Embedding is disabled or restricted by the external video provider."
          : availabilityStatus === "DELETED"
            ? "This video has been deleted from the external provider."
            : "This video is currently unavailable from the external provider.";
    return (
      <VideoErrorCard
        title={`Video Unavailable (${statusLabel})`}
        message={detail}
        externalUrl={videoUrl}
        provider={resolved.provider}
      />
    );
  }

  if (resolved.error || resolved.mode === "NONE" || !resolved.embedUrl) {
    if (provider === "NONE" && !videoUrl) {
      return (
        <div className="flex aspect-video w-full flex-col items-center justify-center rounded-2xl bg-slate-900 px-6 text-center">
          <Video className="mb-3 h-10 w-10 text-slate-500" />
          <p className="text-sm font-medium text-slate-300">Text / Resource Lesson</p>
        </div>
      );
    }

    return (
      <VideoErrorCard
        title="Unable to Play Lesson Video"
        message={resolved.error || "Unsupported or invalid video URL."}
        externalUrl={videoUrl}
        provider={provider}
      />
    );
  }

  if (resolved.mode === "VIDEO" && isSafeHttpsVideoSrc(resolved.embedUrl)) {
    if (failedSrc === resolved.embedUrl) {
      return (
        <VideoErrorCard
          title="Video Stream Failed to Load"
          message="Network error or unsupported direct stream format."
          externalUrl={videoUrl || resolved.embedUrl}
          provider={resolved.provider}
        />
      );
    }
    return (
      <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-black">
        <video
          key={resolved.embedUrl}
          src={resolved.embedUrl}
          poster={resolved.posterUrl}
          controls
          autoPlay={autoPlay}
          playsInline
          controlsList="nodownload"
          onError={() => setFailedSrc(resolved.embedUrl)}
          className="absolute inset-0 block h-full w-full object-contain"
        />
      </div>
    );
  }

  if (resolved.mode === "IFRAME" && isTrustedIframeSrc(resolved.embedUrl)) {
    const finalSrc = buildFinalIframeUrl(resolved.embedUrl, resolved.provider, autoPlay);
    if (failedSrc === finalSrc) {
      return (
        <VideoErrorCard
          title="Embedded Player Could Not Load"
          message="Your network or browser blocked the embedded player. You can open the lesson video directly."
          externalUrl={videoUrl || finalSrc}
          provider={resolved.provider}
        />
      );
    }

    return (
      <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-black">
        <iframe
          key={finalSrc}
          src={finalSrc}
          title={title}
          onError={() => setFailedSrc(finalSrc)}
          className="absolute inset-0 block h-full w-full border-0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      </div>
    );
  }

  return (
    <div className="flex aspect-video w-full flex-col items-center justify-center rounded-2xl bg-slate-900 px-6 text-center">
      <AlertTriangle className="mb-2 h-8 w-8 text-rose-400" />
      <p className="text-sm font-medium text-slate-300">
        Blocked untrusted video embed domain.
      </p>
    </div>
  );
}
