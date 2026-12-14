import { AppError } from "@/server/security/http";
import type {
  SafeEmbedConfig,
  VideoMetadataResult,
  VideoProviderAdapter,
  VideoProviderContext,
  VideoUrlValidationResult,
} from "./types";

const GOOGLE_DRIVE_HOSTS = new Set(["drive.google.com", "docs.google.com"]);

export function extractGoogleDriveFileId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (!GOOGLE_DRIVE_HOSTS.has(parsed.hostname.toLowerCase())) return null;

    // /file/d/<FILE_ID>/view or /document|presentation|spreadsheets/d/<FILE_ID>/edit
    const match = /\/(?:file|document|presentation|spreadsheets)\/d\/([A-Za-z0-9_-]{10,120})/.exec(
      parsed.pathname
    );
    if (match?.[1]) return match[1];

    // /open?id=<FILE_ID> or /uc?id=<FILE_ID>
    const idParam = parsed.searchParams.get("id");
    if (idParam && /^[A-Za-z0-9_-]{10,120}$/.test(idParam)) return idParam;

    return null;
  } catch {
    return null;
  }
}

export class GoogleDriveVideoAdapter implements VideoProviderAdapter {
  readonly provider = "GOOGLE_DRIVE" as const;

  extractResourceId(rawUrl: string) {
    const id = extractGoogleDriveFileId(rawUrl);
    return id ? { resourceId: id } : null;
  }

  validateUrl(rawUrl: string): VideoUrlValidationResult {
    const fileId = extractGoogleDriveFileId(rawUrl);
    if (!fileId) {
      return {
        valid: false,
        provider: "GOOGLE_DRIVE",
        resourceId: "",
        normalizedUrl: rawUrl.trim(),
        error: "Invalid Google Drive URL. Use a drive.google.com/file/d/<id>/view or /preview link.",
      };
    }

    return {
      valid: true,
      provider: "GOOGLE_DRIVE",
      resourceId: fileId,
      normalizedUrl: `https://drive.google.com/file/d/${fileId}/view`,
    };
  }

  generateEmbedConfig(params: {
    rawUrl?: string;
    resourceId?: string;
    thumbnailUrl?: string;
  }): SafeEmbedConfig {
    const fileId = params.resourceId || (params.rawUrl ? extractGoogleDriveFileId(params.rawUrl) : null);
    if (!fileId) {
      return {
        provider: "GOOGLE_DRIVE",
        mode: "NONE",
        embedUrl: null,
        aspectRatio: "16:9",
        controls: true,
        error: "Could not extract Google Drive file ID.",
      };
    }

    let embedUrl = `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/preview`;
    let allowlistDomain = "drive.google.com";
    if (params.rawUrl) {
      try {
        const parsed = new URL(params.rawUrl.trim());
        const docsMatch = /^\/(document|presentation|spreadsheets)\/d\/([A-Za-z0-9_-]{10,120})/.exec(
          parsed.pathname
        );
        if (parsed.hostname.toLowerCase() === "docs.google.com" && docsMatch) {
          embedUrl = `https://docs.google.com/${docsMatch[1]}/d/${encodeURIComponent(docsMatch[2])}/preview`;
          allowlistDomain = "docs.google.com";
        }
      } catch {
        // Keep standard drive.google.com preview URL
      }
    }

    return {
      provider: "GOOGLE_DRIVE",
      mode: "IFRAME",
      embedUrl,
      allowlistDomain,
      posterUrl: params.thumbnailUrl,
      aspectRatio: "16:9",
      controls: true,
      warning:
        "Ensure Google Drive file sharing is set to 'Anyone with the link can view' without forcing automatic permission changes.",
    };
  }

  async fetchMetadata(rawUrl: string, context?: VideoProviderContext): Promise<VideoMetadataResult> {
    const fileId = extractGoogleDriveFileId(rawUrl);
    if (!fileId) {
      throw new AppError("INVALID_VIDEO_URL", "Invalid Google Drive video URL.", 400);
    }

    const apiKey = context?.apiKey || process.env.GOOGLE_API_KEY;
    if (!context?.accessToken && !apiKey) {
      return {
        provider: "GOOGLE_DRIVE",
        resourceId: fileId,
        availabilityStatus: "UNKNOWN",
        embeddable: true,
      };
    }

    const url = new URL(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`);
    url.searchParams.set(
      "fields",
      "id,name,mimeType,thumbnailLink,videoMediaMetadata,shared,permissions(type,role)"
    );
    if (!context?.accessToken && apiKey) {
      url.searchParams.set("key", apiKey);
    }

    const headers: Record<string, string> = {};
    if (context?.accessToken) {
      headers.Authorization = `Bearer ${context.accessToken}`;
    }

    const res = await fetch(url.toString(), { headers });
    if (res.status === 403 || res.status === 404) {
      return {
        provider: "GOOGLE_DRIVE",
        resourceId: fileId,
        availabilityStatus: res.status === 404 ? "UNAVAILABLE" : "PRIVATE",
        embeddable: false,
        error:
          "This Google Drive file is inaccessible or private. Update the file's sharing permissions in Google Drive (e.g. 'Anyone with the link - Viewer') and retry.",
      };
    }
    if (!res.ok) {
      throw new AppError("GOOGLE_DRIVE_API_ERROR", `Google Drive API error (${res.status}).`, 502);
    }

    const data = (await res.json()) as {
      id: string;
      name?: string;
      mimeType?: string;
      thumbnailLink?: string;
      shared?: boolean;
      videoMediaMetadata?: { durationMillis?: string };
      permissions?: Array<{ type?: string; role?: string }>;
    };

    const durationMillis = Number(data.videoMediaMetadata?.durationMillis || 0);
    const durationSeconds = durationMillis > 0 ? Math.round(durationMillis / 1000) : undefined;
    const hasPublicAnyone = Boolean(
      data.permissions?.some((p) => p.type === "anyone") || data.shared
    );

    if (data.permissions && !hasPublicAnyone) {
      return {
        provider: "GOOGLE_DRIVE",
        resourceId: fileId,
        title: data.name,
        thumbnailUrl: data.thumbnailLink,
        durationSeconds,
        durationMinutes: durationSeconds ? Math.max(1, Math.round(durationSeconds / 60)) : undefined,
        availabilityStatus: "RESTRICTED",
        embeddable: false,
        error:
          "Google Drive file is restricted to private access. Share the file with 'Anyone with the link' in Google Drive so enrolled students can stream it.",
        rawMetadata: { mimeType: data.mimeType, shared: data.shared },
      };
    }

    return {
      provider: "GOOGLE_DRIVE",
      resourceId: fileId,
      title: data.name,
      thumbnailUrl: data.thumbnailLink,
      durationSeconds,
      durationMinutes: durationSeconds ? Math.max(1, Math.round(durationSeconds / 60)) : undefined,
      availabilityStatus: "AVAILABLE",
      embeddable: true,
      rawMetadata: { mimeType: data.mimeType, shared: data.shared },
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
