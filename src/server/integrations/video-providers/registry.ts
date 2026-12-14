import type { VideoProvider } from "@/server/models/lms.model";
import { AppError } from "@/server/security/http";
import { DropboxVideoAdapter } from "./dropbox.adapter";
import { GoogleDriveVideoAdapter } from "./google-drive.adapter";
import { ImageKitVideoAdapter, isValidImageKitHost } from "./imagekit.adapter";
import type { SafeEmbedConfig, VideoProviderAdapter, VideoProviderContext } from "./types";
import { VimeoVideoAdapter } from "./vimeo.adapter";
import { YouTubeVideoAdapter } from "./youtube.adapter";

export const ALLOWED_EMBED_DOMAINS = new Set([
  "www.youtube-nocookie.com",
  "www.youtube.com",
  "player.vimeo.com",
  "drive.google.com",
  "www.dropbox.com",
  "dl.dropboxusercontent.com",
  "ik.imagekit.io",
]);

const youtubeAdapter = new YouTubeVideoAdapter();
const vimeoAdapter = new VimeoVideoAdapter();
const driveAdapter = new GoogleDriveVideoAdapter();
const dropboxAdapter = new DropboxVideoAdapter();
const imageKitAdapter = new ImageKitVideoAdapter();

const ADAPTERS: Partial<Record<VideoProvider, VideoProviderAdapter>> = {
  YOUTUBE: youtubeAdapter,
  VIMEO: vimeoAdapter,
  GOOGLE_DRIVE: driveAdapter,
  DROPBOX: dropboxAdapter,
  IMAGEKIT: imageKitAdapter,
};

export function getVideoProviderAdapter(provider: VideoProvider): VideoProviderAdapter | null {
  return ADAPTERS[provider] ?? null;
}

export function isSafeEmbedDomain(rawEmbedUrl: string): boolean {
  try {
    const parsed = new URL(rawEmbedUrl);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_EMBED_DOMAINS.has(host) || host.endsWith(".imagekit.io");
  } catch {
    return false;
  }
}

export function assertNoHtmlOrScriptInjection(rawInput: string): void {
  const lower = rawInput.toLowerCase();
  if (
    lower.includes("<iframe") ||
    lower.includes("<script") ||
    lower.includes("javascript:") ||
    lower.includes("data:text/html") ||
    lower.includes("vbscript:")
  ) {
    throw new AppError(
      "UNSAFE_VIDEO_URL",
      "Raw HTML, iframe tags, and script URLs are strictly prohibited.",
      400
    );
  }
}

export function detectAndValidateVideoUrl(
  rawUrl?: string,
  preferredProvider?: VideoProvider,
  context?: VideoProviderContext
): {
  provider: VideoProvider;
  normalizedUrl: string;
  resourceId?: string;
  privacyHash?: string;
  embedUrl?: string;
} {
  const trimmed = (rawUrl ?? "").trim();
  if (!trimmed) {
    return { provider: "NONE", normalizedUrl: "" };
  }

  assertNoHtmlOrScriptInjection(trimmed);

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new AppError("INVALID_VIDEO_URL", "Please enter a valid https:// video URL.", 400);
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new AppError("INVALID_VIDEO_URL", "Only http/https video URLs are supported.", 400);
  }

  if (preferredProvider && preferredProvider !== "NONE" && preferredProvider !== "MP4") {
    const adapter = getVideoProviderAdapter(preferredProvider);
    if (adapter) {
      const check = adapter.validateUrl(trimmed, context);
      if (!check.valid) {
        throw new AppError("INVALID_VIDEO_URL", check.error || "Invalid video URL for selected provider.", 400);
      }
      const embed = adapter.generateEmbedConfig({
        rawUrl: check.normalizedUrl,
        resourceId: check.resourceId,
        privacyHash: check.privacyHash,
        context,
      });
      return {
        provider: preferredProvider,
        normalizedUrl: check.normalizedUrl,
        resourceId: check.resourceId || undefined,
        privacyHash: check.privacyHash,
        embedUrl: embed.embedUrl || undefined,
      };
    }
  }

  const host = parsed.hostname.toLowerCase();

  if (host.includes("youtube.com") || host === "youtu.be" || host.includes("youtube-nocookie.com")) {
    const check = youtubeAdapter.validateUrl(trimmed);
    if (!check.valid) throw new AppError("INVALID_VIDEO_URL", check.error || "Invalid YouTube URL.", 400);
    const embed = youtubeAdapter.generateEmbedConfig({ rawUrl: check.normalizedUrl, resourceId: check.resourceId });
    return {
      provider: "YOUTUBE",
      normalizedUrl: check.normalizedUrl,
      resourceId: check.resourceId,
      embedUrl: embed.embedUrl || undefined,
    };
  }

  if (host.includes("vimeo.com")) {
    const check = vimeoAdapter.validateUrl(trimmed);
    if (!check.valid) throw new AppError("INVALID_VIDEO_URL", check.error || "Invalid Vimeo URL.", 400);
    const embed = vimeoAdapter.generateEmbedConfig({
      rawUrl: check.normalizedUrl,
      resourceId: check.resourceId,
      privacyHash: check.privacyHash,
    });
    return {
      provider: "VIMEO",
      normalizedUrl: check.normalizedUrl,
      resourceId: check.resourceId,
      privacyHash: check.privacyHash,
      embedUrl: embed.embedUrl || undefined,
    };
  }

  if (host === "drive.google.com" || host === "docs.google.com") {
    const check = driveAdapter.validateUrl(trimmed);
    if (!check.valid) throw new AppError("INVALID_VIDEO_URL", check.error || "Invalid Google Drive URL.", 400);
    const embed = driveAdapter.generateEmbedConfig({ rawUrl: check.normalizedUrl, resourceId: check.resourceId });
    return {
      provider: "GOOGLE_DRIVE",
      normalizedUrl: check.normalizedUrl,
      resourceId: check.resourceId,
      embedUrl: embed.embedUrl || undefined,
    };
  }

  if (host.includes("dropbox.com") || host === "dl.dropboxusercontent.com") {
    const check = dropboxAdapter.validateUrl(trimmed);
    if (!check.valid) throw new AppError("INVALID_VIDEO_URL", check.error || "Invalid Dropbox URL.", 400);
    const embed = dropboxAdapter.generateEmbedConfig({ rawUrl: check.normalizedUrl });
    return {
      provider: "DROPBOX",
      normalizedUrl: check.normalizedUrl,
      resourceId: check.resourceId,
      embedUrl: embed.embedUrl || undefined,
    };
  }

  if (isValidImageKitHost(host)) {
    const check = imageKitAdapter.validateUrl(trimmed, context);
    if (!check.valid) throw new AppError("INVALID_VIDEO_URL", check.error || "Invalid ImageKit URL.", 400);
    const embed = imageKitAdapter.generateEmbedConfig({ rawUrl: check.normalizedUrl, context });
    return {
      provider: "IMAGEKIT",
      normalizedUrl: check.normalizedUrl,
      resourceId: check.resourceId,
      embedUrl: embed.embedUrl || undefined,
    };
  }

  if (/\.(mp4|webm|ogg|m3u8)(\?.*)?$/i.test(parsed.pathname)) {
    return {
      provider: "MP4",
      normalizedUrl: trimmed,
      embedUrl: trimmed,
    };
  }

  throw new AppError(
    "UNSUPPORTED_VIDEO_URL",
    "Unsupported video host. Supported providers: YouTube, Vimeo, Google Drive, Dropbox, ImageKit, or direct .mp4/.webm/.m3u8 video URL.",
    400
  );
}

export function buildSafeEmbedConfigForLesson(params: {
  provider: VideoProvider;
  videoUrl?: string;
  resourceId?: string;
  privacyHash?: string;
  thumbnailUrl?: string;
  context?: VideoProviderContext;
}): SafeEmbedConfig {
  if (params.provider === "NONE" || (!params.videoUrl && !params.resourceId)) {
    return {
      provider: "NONE",
      mode: "NONE",
      embedUrl: null,
      aspectRatio: "16:9",
      controls: true,
    };
  }

  if (params.videoUrl) {
    try {
      assertNoHtmlOrScriptInjection(params.videoUrl);
    } catch {
      return {
        provider: params.provider,
        mode: "NONE",
        embedUrl: null,
        aspectRatio: "16:9",
        controls: true,
        error: "Blocked unsafe video URL.",
      };
    }
  }

  const adapter = getVideoProviderAdapter(params.provider);
  if (adapter) {
    return adapter.generateEmbedConfig({
      rawUrl: params.videoUrl,
      resourceId: params.resourceId,
      privacyHash: params.privacyHash,
      thumbnailUrl: params.thumbnailUrl,
      context: params.context,
    });
  }

  if (params.provider === "MP4" && params.videoUrl) {
    try {
      const u = new URL(params.videoUrl);
      if (u.protocol === "https:" || u.protocol === "http:") {
        return {
          provider: "MP4",
          mode: "VIDEO",
          embedUrl: u.toString(),
          posterUrl: params.thumbnailUrl,
          aspectRatio: "16:9",
          controls: true,
        };
      }
    } catch {
      // fall through
    }
  }

  return {
    provider: params.provider,
    mode: "NONE",
    embedUrl: null,
    aspectRatio: "16:9",
    controls: true,
    error: "Unsupported video provider.",
  };
}
