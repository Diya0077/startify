import { AppError } from "@/server/security/http";
import type {
  SafeEmbedConfig,
  VideoMetadataResult,
  VideoProviderAdapter,
  VideoProviderContext,
  VideoUrlValidationResult,
} from "./types";

const VIMEO_HOSTS = new Set(["vimeo.com", "www.vimeo.com", "player.vimeo.com"]);

export function extractVimeoIds(rawUrl: string): { videoId: string; privacyHash?: string } | null {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase();
    if (!VIMEO_HOSTS.has(host)) return null;

    const segments = parsed.pathname.split("/").filter(Boolean);
    const hParam = parsed.searchParams.get("h") || undefined;

    if (host === "player.vimeo.com") {
      // /video/123456789?h=abcdef1234
      const idx = segments.indexOf("video");
      const id = idx >= 0 ? segments[idx + 1] : segments[0];
      if (id && /^\d+$/.test(id)) {
        return { videoId: id, privacyHash: hParam };
      }
      return null;
    }

    // Standard or unlisted URL: vimeo.com/123456789 or vimeo.com/123456789/abcdef1234
    // or vimeo.com/channels/staffpicks/123456789
    const numericIdx = segments.findIndex((s) => /^\d+$/.test(s));
    if (numericIdx === -1) return null;

    const videoId = segments[numericIdx];
    const hashSegment = segments[numericIdx + 1];
    const privacyHash =
      hParam || (hashSegment && /^[A-Za-z0-9]{6,20}$/.test(hashSegment) ? hashSegment : undefined);

    return { videoId, privacyHash };
  } catch {
    return null;
  }
}

export class VimeoVideoAdapter implements VideoProviderAdapter {
  readonly provider = "VIMEO" as const;

  extractResourceId(rawUrl: string) {
    const parsed = extractVimeoIds(rawUrl);
    return parsed ? { resourceId: parsed.videoId, privacyHash: parsed.privacyHash } : null;
  }

  validateUrl(rawUrl: string): VideoUrlValidationResult {
    const extracted = extractVimeoIds(rawUrl);
    if (!extracted) {
      return {
        valid: false,
        provider: "VIMEO",
        resourceId: "",
        normalizedUrl: rawUrl.trim(),
        error: "Invalid Vimeo URL. Paste a vimeo.com/<id> or unlisted vimeo.com/<id>/<hash> URL.",
      };
    }

    const normalizedUrl = extracted.privacyHash
      ? `https://vimeo.com/${extracted.videoId}/${extracted.privacyHash}`
      : `https://vimeo.com/${extracted.videoId}`;

    return {
      valid: true,
      provider: "VIMEO",
      resourceId: extracted.videoId,
      privacyHash: extracted.privacyHash,
      normalizedUrl,
    };
  }

  generateEmbedConfig(params: {
    rawUrl?: string;
    resourceId?: string;
    privacyHash?: string;
    thumbnailUrl?: string;
  }): SafeEmbedConfig {
    const extracted = params.rawUrl ? extractVimeoIds(params.rawUrl) : null;
    const videoId = params.resourceId || extracted?.videoId;
    const privacyHash = params.privacyHash || extracted?.privacyHash;

    if (!videoId) {
      return {
        provider: "VIMEO",
        mode: "NONE",
        embedUrl: null,
        aspectRatio: "16:9",
        controls: true,
        error: "Could not extract Vimeo video ID.",
      };
    }

    const embedUrl = privacyHash
      ? `https://player.vimeo.com/video/${encodeURIComponent(videoId)}?h=${encodeURIComponent(privacyHash)}`
      : `https://player.vimeo.com/video/${encodeURIComponent(videoId)}`;

    return {
      provider: "VIMEO",
      mode: "IFRAME",
      embedUrl,
      allowlistDomain: "player.vimeo.com",
      posterUrl: params.thumbnailUrl,
      aspectRatio: "16:9",
      controls: true,
    };
  }

  async fetchMetadata(rawUrl: string, context?: VideoProviderContext): Promise<VideoMetadataResult> {
    const extracted = extractVimeoIds(rawUrl);
    if (!extracted) {
      throw new AppError("INVALID_VIDEO_URL", "Invalid Vimeo video URL.", 400);
    }

    // If creator connected Vimeo OAuth token, query Vimeo API directly for full metadata & privacy settings
    if (context?.accessToken) {
      const apiUrl = `https://api.vimeo.com/videos/${encodeURIComponent(extracted.videoId)}`;
      const res = await fetch(apiUrl, {
        headers: {
          Authorization: `Bearer ${context.accessToken}`,
          Accept: "application/vnd.vimeo.*+json;version=3.4",
        },
      });

      if (res.status === 401 || res.status === 403) {
        return {
          provider: "VIMEO",
          resourceId: extracted.videoId,
          privacyHash: extracted.privacyHash,
          availabilityStatus: "PRIVATE",
          embeddable: false,
          error: "Vimeo video is private or your Vimeo OAuth token lacks access.",
        };
      }
      if (res.status === 404) {
        return {
          provider: "VIMEO",
          resourceId: extracted.videoId,
          privacyHash: extracted.privacyHash,
          availabilityStatus: "UNAVAILABLE",
          embeddable: false,
          error: "Vimeo video not found.",
        };
      }
      if (res.ok) {
        const data = (await res.json()) as {
          name?: string;
          description?: string;
          duration?: number;
          pictures?: { base_link?: string; sizes?: Array<{ link?: string }> };
          privacy?: { view?: string; embed?: string };
        };

        const embedSetting = data.privacy?.embed;
        const viewSetting = data.privacy?.view;
        const embeddable = embedSetting !== "private";
        const availabilityStatus =
          viewSetting === "disable" || viewSetting === "nobody"
            ? "PRIVATE"
            : !embeddable
              ? "RESTRICTED"
              : "AVAILABLE";

        return {
          provider: "VIMEO",
          resourceId: extracted.videoId,
          privacyHash: extracted.privacyHash,
          title: data.name,
          description: data.description,
          durationSeconds: data.duration ?? 0,
          durationMinutes: data.duration ? Math.max(1, Math.round(data.duration / 60)) : undefined,
          thumbnailUrl: data.pictures?.sizes?.at(-1)?.link || data.pictures?.base_link,
          availabilityStatus,
          embeddable,
          error: !embeddable
            ? "Embedding is restricted on this Vimeo video's privacy settings."
            : undefined,
          rawMetadata: { privacy: data.privacy },
        };
      }
    }

    // Fallback to official Vimeo oEmbed endpoint for public/unlisted videos
    const targetUrl = extracted.privacyHash
      ? `https://vimeo.com/${extracted.videoId}/${extracted.privacyHash}`
      : `https://vimeo.com/${extracted.videoId}`;
    const oembedUrl = `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(targetUrl)}`;

    try {
      const oRes = await fetch(oembedUrl);
      if (oRes.status === 403) {
        return {
          provider: "VIMEO",
          resourceId: extracted.videoId,
          privacyHash: extracted.privacyHash,
          availabilityStatus: "RESTRICTED",
          embeddable: false,
          error: "Vimeo embedding is restricted for this video (domain-level privacy or private video).",
        };
      }
      if (oRes.status === 404) {
        return {
          provider: "VIMEO",
          resourceId: extracted.videoId,
          privacyHash: extracted.privacyHash,
          availabilityStatus: "UNAVAILABLE",
          embeddable: false,
          error: "Vimeo video is private or unavailable. Connect your Vimeo account for private videos.",
        };
      }
      if (oRes.ok) {
        const meta = (await oRes.json()) as {
          title?: string;
          description?: string;
          duration?: number;
          thumbnail_url?: string;
        };
        return {
          provider: "VIMEO",
          resourceId: extracted.videoId,
          privacyHash: extracted.privacyHash,
          title: meta.title,
          description: meta.description,
          durationSeconds: meta.duration,
          durationMinutes: meta.duration ? Math.max(1, Math.round(meta.duration / 60)) : undefined,
          thumbnailUrl: meta.thumbnail_url,
          availabilityStatus: "AVAILABLE",
          embeddable: true,
        };
      }
    } catch {
      // network unavailable in offline test environment -> return UNKNOWN gracefully
    }

    return {
      provider: "VIMEO",
      resourceId: extracted.videoId,
      privacyHash: extracted.privacyHash,
      availabilityStatus: "UNKNOWN",
      embeddable: true,
    };
  }

  async validatePlaybackAccess(rawUrl: string, context?: VideoProviderContext) {
    const meta = await this.fetchMetadata(rawUrl, context);
    return {
      accessible: meta.embeddable && (meta.availabilityStatus === "AVAILABLE" || meta.availabilityStatus === "UNKNOWN"),
      availabilityStatus: meta.availabilityStatus,
      reason: meta.error,
    };
  }

  async refreshMetadata(rawUrl: string, context?: VideoProviderContext) {
    return this.fetchMetadata(rawUrl, context);
  }
}
