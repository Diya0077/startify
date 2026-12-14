import { AppError } from "@/server/security/http";
import type {
  SafeEmbedConfig,
  VideoMetadataResult,
  VideoProviderAdapter,
  VideoProviderContext,
  VideoUrlValidationResult,
} from "./types";

const DROPBOX_HOSTS = new Set(["dropbox.com", "www.dropbox.com", "dl.dropboxusercontent.com"]);

export function extractDropboxResourceId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase();
    if (!DROPBOX_HOSTS.has(host)) return null;

    // /scl/fi/<id>/<filename> or /s/<id>/<filename>
    const parts = parsed.pathname.split("/").filter(Boolean);
    if (parts[0] === "scl" && parts[1] === "fi" && parts[2]) {
      return parts[2];
    }
    if (parts[0] === "s" && parts[1]) {
      return parts[1];
    }
    if (host === "dl.dropboxusercontent.com" && parts.length > 0) {
      return parts.join("/");
    }
    return null;
  } catch {
    return null;
  }
}

export function buildDropboxStreamUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (!DROPBOX_HOSTS.has(parsed.hostname.toLowerCase())) return null;
    parsed.searchParams.delete("dl");
    parsed.searchParams.set("raw", "1");
    return parsed.toString();
  } catch {
    return null;
  }
}

export class DropboxVideoAdapter implements VideoProviderAdapter {
  readonly provider = "DROPBOX" as const;

  extractResourceId(rawUrl: string) {
    const id = extractDropboxResourceId(rawUrl);
    return id ? { resourceId: id } : null;
  }

  validateUrl(rawUrl: string): VideoUrlValidationResult {
    const resourceId = extractDropboxResourceId(rawUrl);
    if (!resourceId) {
      return {
        valid: false,
        provider: "DROPBOX",
        resourceId: "",
        normalizedUrl: rawUrl.trim(),
        error: "Invalid Dropbox shared link. Use a dropbox.com/s/... or dropbox.com/scl/fi/... shared video link.",
      };
    }

    return {
      valid: true,
      provider: "DROPBOX",
      resourceId,
      normalizedUrl: rawUrl.trim(),
    };
  }

  generateEmbedConfig(params: {
    rawUrl?: string;
    thumbnailUrl?: string;
  }): SafeEmbedConfig {
    if (!params.rawUrl) {
      return {
        provider: "DROPBOX",
        mode: "NONE",
        embedUrl: null,
        aspectRatio: "16:9",
        controls: true,
        error: "Missing Dropbox shared link.",
      };
    }

    const streamUrl = buildDropboxStreamUrl(params.rawUrl);
    if (!streamUrl) {
      return {
        provider: "DROPBOX",
        mode: "NONE",
        embedUrl: null,
        aspectRatio: "16:9",
        controls: true,
        error: "Invalid Dropbox shared link.",
      };
    }

    return {
      provider: "DROPBOX",
      mode: "VIDEO",
      embedUrl: streamUrl,
      allowlistDomain: "www.dropbox.com",
      posterUrl: params.thumbnailUrl,
      aspectRatio: "16:9",
      controls: true,
      warning: "Dropbox playback depends on the creator's shared-link permissions remaining active.",
    };
  }

  async fetchMetadata(rawUrl: string, context?: VideoProviderContext): Promise<VideoMetadataResult> {
    const validation = this.validateUrl(rawUrl);
    if (!validation.valid) {
      throw new AppError("INVALID_VIDEO_URL", validation.error || "Invalid Dropbox shared link.", 400);
    }

    if (context?.accessToken) {
      const res = await fetch("https://api.dropboxapi.com/2/sharing/get_shared_link_metadata", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${context.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ url: rawUrl.trim() }),
      });

      if (res.status === 401 || res.status === 403 || res.status === 409) {
        return {
          provider: "DROPBOX",
          resourceId: validation.resourceId,
          availabilityStatus: "RESTRICTED",
          embeddable: false,
          error:
            "Dropbox shared link is restricted, expired, or invalid. Ensure the Dropbox shared link allows anyone with the link to view.",
        };
      }
      if (res.ok) {
        const meta = (await res.json()) as {
          name?: string;
          id?: string;
          link_permissions?: { resolved_visibility?: { ".tag"?: string } };
        };
        const visibility = meta.link_permissions?.resolved_visibility?.[".tag"];
        const restricted = visibility === "team_only" || visibility === "password";
        return {
          provider: "DROPBOX",
          resourceId: meta.id || validation.resourceId,
          title: meta.name,
          availabilityStatus: restricted ? "RESTRICTED" : "AVAILABLE",
          embeddable: !restricted,
          error: restricted
            ? "Dropbox link is password-protected or team-only and cannot be embedded in the student player."
            : undefined,
          rawMetadata: { visibility },
        };
      }
    }

    return {
      provider: "DROPBOX",
      resourceId: validation.resourceId,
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
