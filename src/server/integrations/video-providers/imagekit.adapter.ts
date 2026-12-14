import crypto from "node:crypto";
import { AppError } from "@/server/security/http";
import type {
  SafeEmbedConfig,
  VideoMetadataResult,
  VideoProviderAdapter,
  VideoProviderContext,
  VideoUrlValidationResult,
} from "./types";

const IMAGEKIT_HOST_SUFFIX = ".imagekit.io";

export function isValidImageKitHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === "ik.imagekit.io" || lower.endsWith(IMAGEKIT_HOST_SUFFIX);
}

export class ImageKitVideoAdapter implements VideoProviderAdapter {
  readonly provider = "IMAGEKIT" as const;

  extractResourceId(rawUrl: string) {
    try {
      const parsed = new URL(rawUrl.trim());
      if (!isValidImageKitHost(parsed.hostname)) return null;
      const cleanPath = parsed.pathname.replace(/^\/+/, "");
      return cleanPath ? { resourceId: cleanPath } : null;
    } catch {
      return null;
    }
  }

  validateUrl(rawUrl: string, context?: VideoProviderContext): VideoUrlValidationResult {
    try {
      const parsed = new URL(rawUrl.trim());
      if (parsed.protocol !== "https:") {
        return {
          valid: false,
          provider: "IMAGEKIT",
          resourceId: "",
          normalizedUrl: rawUrl.trim(),
          error: "ImageKit video URLs must use HTTPS.",
        };
      }
      if (!isValidImageKitHost(parsed.hostname)) {
        return {
          valid: false,
          provider: "IMAGEKIT",
          resourceId: "",
          normalizedUrl: rawUrl.trim(),
          error: "URL must be hosted on an ImageKit endpoint (ik.imagekit.io).",
        };
      }

      // If creator configured their own ImageKit endpoint, enforce it rather than using Startify's quota!
      if (context?.imagekitConfig?.urlEndpoint) {
        const expectedBase = context.imagekitConfig.urlEndpoint.replace(/\/+$/, "");
        if (!rawUrl.trim().startsWith(expectedBase)) {
          return {
            valid: false,
            provider: "IMAGEKIT",
            resourceId: "",
            normalizedUrl: rawUrl.trim(),
            error: `Video URL must belong to your connected ImageKit endpoint (${expectedBase}).`,
          };
        }
      }

      const path = parsed.pathname.replace(/^\/+/, "");
      if (!path) {
        return {
          valid: false,
          provider: "IMAGEKIT",
          resourceId: "",
          normalizedUrl: rawUrl.trim(),
          error: "ImageKit URL is missing the video file path.",
        };
      }

      return {
        valid: true,
        provider: "IMAGEKIT",
        resourceId: path,
        normalizedUrl: parsed.toString(),
      };
    } catch {
      return {
        valid: false,
        provider: "IMAGEKIT",
        resourceId: "",
        normalizedUrl: rawUrl.trim(),
        error: "Invalid ImageKit video URL.",
      };
    }
  }

  generateSignedUrlIfConfigured(rawUrl: string, context?: VideoProviderContext): string {
    const privateKey = context?.imagekitConfig?.privateKey;
    const urlEndpoint = context?.imagekitConfig?.urlEndpoint?.replace(/\/+$/, "");
    if (!privateKey || !urlEndpoint || !rawUrl.startsWith(urlEndpoint)) {
      return rawUrl;
    }

    const expire = Math.floor(Date.now() / 1000) + 3600;
    const relativePath = rawUrl.slice(urlEndpoint.length);
    const strToSign = `${relativePath}${expire}`;
    const signature = crypto.createHmac("sha1", privateKey).update(strToSign).digest("hex");
    const url = new URL(rawUrl);
    url.searchParams.set("ik-t", String(expire));
    url.searchParams.set("ik-s", signature);
    return url.toString();
  }

  generateThumbnailUrl(rawUrl: string): string | undefined {
    try {
      const parsed = new URL(rawUrl.trim());
      if (!isValidImageKitHost(parsed.hostname)) return undefined;
      // ImageKit video thumbnail transformation: <url>/ik-thumbnail.jpg
      if (parsed.pathname.endsWith(".m3u8")) return undefined;
      return `${parsed.origin}${parsed.pathname}/ik-thumbnail.jpg?tr=w-640,h-360`;
    } catch {
      return undefined;
    }
  }

  generateEmbedConfig(params: {
    rawUrl?: string;
    thumbnailUrl?: string;
    context?: VideoProviderContext;
  }): SafeEmbedConfig {
    if (!params.rawUrl) {
      return {
        provider: "IMAGEKIT",
        mode: "NONE",
        embedUrl: null,
        aspectRatio: "16:9",
        controls: true,
        error: "Missing ImageKit video URL.",
      };
    }

    const validation = this.validateUrl(params.rawUrl, params.context);
    if (!validation.valid) {
      return {
        provider: "IMAGEKIT",
        mode: "NONE",
        embedUrl: null,
        aspectRatio: "16:9",
        controls: true,
        error: validation.error,
      };
    }

    const playbackUrl = this.generateSignedUrlIfConfigured(validation.normalizedUrl, params.context);
    return {
      provider: "IMAGEKIT",
      mode: "VIDEO",
      embedUrl: playbackUrl,
      allowlistDomain: "ik.imagekit.io",
      posterUrl: params.thumbnailUrl || this.generateThumbnailUrl(validation.normalizedUrl),
      aspectRatio: "16:9",
      controls: true,
    };
  }

  async fetchMetadata(rawUrl: string, context?: VideoProviderContext): Promise<VideoMetadataResult> {
    const validation = this.validateUrl(rawUrl, context);
    if (!validation.valid) {
      throw new AppError("INVALID_VIDEO_URL", validation.error || "Invalid ImageKit URL.", 400);
    }

    return {
      provider: "IMAGEKIT",
      resourceId: validation.resourceId,
      thumbnailUrl: this.generateThumbnailUrl(validation.normalizedUrl),
      availabilityStatus: "AVAILABLE",
      embeddable: true,
    };
  }

  async validatePlaybackAccess(rawUrl: string, context?: VideoProviderContext) {
    const validation = this.validateUrl(rawUrl, context);
    return {
      accessible: validation.valid,
      availabilityStatus: validation.valid ? ("AVAILABLE" as const) : ("UNAVAILABLE" as const),
      reason: validation.error,
    };
  }
}
