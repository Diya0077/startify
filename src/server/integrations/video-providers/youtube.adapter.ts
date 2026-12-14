import { AppError } from "@/server/security/http";
import type {
  ImportedPlaylistItem,
  ImportedPlaylistResult,
  SafeEmbedConfig,
  VideoMetadataResult,
  VideoProviderAdapter,
  VideoProviderContext,
  VideoUrlValidationResult,
} from "./types";

const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtu.be",
  "www.youtube-nocookie.com",
  "youtube-nocookie.com",
]);

export function parseIso8601DurationSeconds(iso?: string): number {
  if (!iso) return 0;
  const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i.exec(iso.trim());
  if (!match) return 0;
  const hours = Number(match[1] || 0);
  const minutes = Number(match[2] || 0);
  const seconds = Number(match[3] || 0);
  return hours * 3600 + minutes * 60 + seconds;
}

export function extractYouTubePlaylistId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (/^[A-Za-z0-9_-]{13,64}$/.test(trimmed) && (trimmed.startsWith("PL") || trimmed.startsWith("UU") || trimmed.startsWith("OL"))) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (!YOUTUBE_HOSTS.has(host)) return null;
    const listId = parsed.searchParams.get("list");
    if (listId && /^[A-Za-z0-9_-]{10,80}$/.test(listId)) {
      return listId;
    }
    return null;
  } catch {
    return null;
  }
}

export function extractYouTubeVideoId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase();
    if (!YOUTUBE_HOSTS.has(host)) return null;

    if (host === "youtu.be") {
      const id = parsed.pathname.split("/").filter(Boolean)[0];
      return id && /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : null;
    }

    const v = parsed.searchParams.get("v");
    if (v && /^[A-Za-z0-9_-]{6,20}$/.test(v)) return v;

    const parts = parsed.pathname.split("/").filter(Boolean);
    if ((parts[0] === "embed" || parts[0] === "shorts" || parts[0] === "live") && parts[1]) {
      return /^[A-Za-z0-9_-]{6,20}$/.test(parts[1]) ? parts[1] : null;
    }
    return null;
  } catch {
    return null;
  }
}

function buildAuthHeaders(context?: VideoProviderContext): Record<string, string> {
  if (context?.accessToken) {
    return { Authorization: `Bearer ${context.accessToken}` };
  }
  return {};
}

function resolveYouTubeApiKey(context?: VideoProviderContext): string | undefined {
  return context?.apiKey || process.env.YOUTUBE_API_KEY || process.env.GOOGLE_API_KEY;
}

export class YouTubeVideoAdapter implements VideoProviderAdapter {
  readonly provider = "YOUTUBE" as const;

  extractResourceId(rawUrl: string): { resourceId: string } | null {
    const videoId = extractYouTubeVideoId(rawUrl);
    if (videoId) return { resourceId: videoId };
    const playlistId = extractYouTubePlaylistId(rawUrl);
    if (playlistId) return { resourceId: playlistId };
    return null;
  }

  validateUrl(rawUrl: string): VideoUrlValidationResult {
    const trimmed = rawUrl.trim();
    const videoId = extractYouTubeVideoId(trimmed);
    if (videoId) {
      return {
        valid: true,
        provider: "YOUTUBE",
        resourceId: videoId,
        normalizedUrl: `https://www.youtube.com/watch?v=${videoId}`,
      };
    }
    const playlistId = extractYouTubePlaylistId(trimmed);
    if (playlistId) {
      return {
        valid: true,
        provider: "YOUTUBE",
        resourceId: playlistId,
        normalizedUrl: `https://www.youtube.com/playlist?list=${playlistId}`,
      };
    }
    return {
      valid: false,
      provider: "YOUTUBE",
      resourceId: "",
      normalizedUrl: trimmed,
      error: "Invalid YouTube video or playlist URL.",
    };
  }

  generateEmbedConfig(params: {
    rawUrl?: string;
    resourceId?: string;
    thumbnailUrl?: string;
  }): SafeEmbedConfig {
    const videoId = params.resourceId || (params.rawUrl ? extractYouTubeVideoId(params.rawUrl) : null);
    if (videoId) {
      return {
        provider: "YOUTUBE",
        mode: "IFRAME",
        embedUrl: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?rel=0&playsinline=1&modestbranding=1`,
        allowlistDomain: "www.youtube-nocookie.com",
        posterUrl: params.thumbnailUrl,
        aspectRatio: "16:9",
        controls: true,
        warning: "Unlisted YouTube videos can still be shared outside Startify if a viewer copies the link.",
      };
    }

    const playlistId = params.rawUrl ? extractYouTubePlaylistId(params.rawUrl) : null;
    if (playlistId) {
      return {
        provider: "YOUTUBE",
        mode: "IFRAME",
        embedUrl: `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(playlistId)}&rel=0&playsinline=1`,
        allowlistDomain: "www.youtube-nocookie.com",
        posterUrl: params.thumbnailUrl,
        aspectRatio: "16:9",
        controls: true,
        warning: "Unlisted YouTube playlists can still be shared outside Startify if a viewer copies the link.",
      };
    }

    return {
      provider: "YOUTUBE",
      mode: "NONE",
      embedUrl: null,
      aspectRatio: "16:9",
      controls: true,
      error: "Could not extract a valid YouTube video or playlist ID.",
    };
  }

  async fetchMetadata(rawUrl: string, context?: VideoProviderContext): Promise<VideoMetadataResult> {
    const videoId = extractYouTubeVideoId(rawUrl);
    if (!videoId) {
      throw new AppError("INVALID_VIDEO_URL", "Invalid YouTube video URL.", 400);
    }

    const apiKey = resolveYouTubeApiKey(context);
    if (!apiKey && !context?.accessToken) {
      return {
        provider: "YOUTUBE",
        resourceId: videoId,
        availabilityStatus: "UNKNOWN",
        embeddable: true,
        thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      };
    }

    const url = new URL("https://www.googleapis.com/youtube/v3/videos");
    url.searchParams.set("part", "snippet,contentDetails,status");
    url.searchParams.set("id", videoId);
    if (!context?.accessToken && apiKey) {
      url.searchParams.set("key", apiKey);
    }

    const res = await fetch(url.toString(), { headers: buildAuthHeaders(context) });
    if (res.status === 403 || res.status === 429) {
      const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
      throw new AppError(
        "YOUTUBE_QUOTA_OR_AUTH",
        body.error?.message || "YouTube Data API quota exceeded or unauthorized.",
        res.status
      );
    }
    if (!res.ok) {
      throw new AppError("YOUTUBE_API_ERROR", `YouTube API returned ${res.status}.`, 502);
    }

    const data = (await res.json()) as {
      items?: Array<{
        id: string;
        snippet?: {
          title?: string;
          description?: string;
          thumbnails?: { high?: { url?: string }; medium?: { url?: string }; default?: { url?: string } };
        };
        contentDetails?: { duration?: string };
        status?: { privacyStatus?: string; embeddable?: boolean; uploadStatus?: string };
      }>;
    };

    const item = data.items?.[0];
    if (!item) {
      return {
        provider: "YOUTUBE",
        resourceId: videoId,
        availabilityStatus: "UNAVAILABLE",
        embeddable: false,
        error: "Video is unavailable, deleted, or private.",
      };
    }

    const durationSeconds = parseIso8601DurationSeconds(item.contentDetails?.duration);
    const durationMinutes = Math.max(1, Math.round(durationSeconds / 60)) || 1;
    const privacy = item.status?.privacyStatus;
    const embeddable = item.status?.embeddable !== false;
    const availabilityStatus =
      privacy === "private" && !context?.accessToken
        ? "PRIVATE"
        : !embeddable
          ? "RESTRICTED"
          : "AVAILABLE";

    return {
      provider: "YOUTUBE",
      resourceId: videoId,
      title: item.snippet?.title,
      description: item.snippet?.description,
      thumbnailUrl:
        item.snippet?.thumbnails?.high?.url ||
        item.snippet?.thumbnails?.medium?.url ||
        item.snippet?.thumbnails?.default?.url,
      durationSeconds,
      durationMinutes,
      availabilityStatus,
      embeddable,
      error: !embeddable ? "Embedding is disabled by the YouTube video owner." : undefined,
      rawMetadata: { privacyStatus: privacy, uploadStatus: item.status?.uploadStatus },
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

  async importPlaylist(rawUrl: string, context?: VideoProviderContext): Promise<ImportedPlaylistResult> {
    const playlistId = extractYouTubePlaylistId(rawUrl);
    if (!playlistId) {
      throw new AppError(
        "INVALID_PLAYLIST_URL",
        "Please provide a valid YouTube playlist URL (containing ?list=...) or playlist ID.",
        400
      );
    }

    const apiKey = resolveYouTubeApiKey(context);
    if (!apiKey && !context?.accessToken) {
      throw new AppError(
        "YOUTUBE_API_NOT_CONFIGURED",
        "YouTube Data API v3 is not configured (set YOUTUBE_API_KEY or connect your Google/YouTube OAuth account).",
        503
      );
    }

    // 1. Fetch playlist details
    const plUrl = new URL("https://www.googleapis.com/youtube/v3/playlists");
    plUrl.searchParams.set("part", "snippet,status");
    plUrl.searchParams.set("id", playlistId);
    if (!context?.accessToken && apiKey) {
      plUrl.searchParams.set("key", apiKey);
    }

    const plRes = await fetch(plUrl.toString(), { headers: buildAuthHeaders(context) });
    if (plRes.status === 401 || plRes.status === 403) {
      const errBody = (await plRes.json().catch(() => ({}))) as { error?: { message?: string } };
      throw new AppError(
        "YOUTUBE_AUTH_OR_QUOTA",
        errBody.error?.message ||
          "Unable to access playlist. Private playlists require connecting your YouTube OAuth 2.0 account.",
        plRes.status
      );
    }
    if (!plRes.ok) {
      throw new AppError("YOUTUBE_API_ERROR", `YouTube playlists API error (${plRes.status}).`, 502);
    }

    const plJson = (await plRes.json()) as {
      items?: Array<{
        id: string;
        snippet?: {
          title?: string;
          description?: string;
          channelTitle?: string;
          thumbnails?: { high?: { url?: string }; medium?: { url?: string }; default?: { url?: string } };
        };
        status?: { privacyStatus?: string };
      }>;
    };

    const playlist = plJson.items?.[0];
    if (!playlist) {
      throw new AppError(
        "PLAYLIST_UNAVAILABLE",
        "Playlist not found or is private. Connect YouTube OAuth if this is a private playlist.",
        404
      );
    }

    if (playlist.status?.privacyStatus === "private" && !context?.accessToken) {
      throw new AppError(
        "YOUTUBE_PRIVATE_PLAYLIST_OAUTH_REQUIRED",
        "This YouTube playlist is private. Connect your YouTube account via OAuth 2.0 to import it.",
        403
      );
    }

    // 2. Paginate through all playlistItems
    type RawPlaylistItem = {
      snippet?: {
        title?: string;
        description?: string;
        position?: number;
        resourceId?: { videoId?: string };
        thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
      };
      status?: { privacyStatus?: string };
    };
    const rawItems: RawPlaylistItem[] = [];
    let nextPageToken: string | undefined;
    let totalResults = 0;

    do {
      const itemsUrl = new URL("https://www.googleapis.com/youtube/v3/playlistItems");
      itemsUrl.searchParams.set("part", "snippet,status");
      itemsUrl.searchParams.set("playlistId", playlistId);
      itemsUrl.searchParams.set("maxResults", "50");
      if (nextPageToken) itemsUrl.searchParams.set("pageToken", nextPageToken);
      if (!context?.accessToken && apiKey) {
        itemsUrl.searchParams.set("key", apiKey);
      }

      const itemsRes = await fetch(itemsUrl.toString(), { headers: buildAuthHeaders(context) });
      if (!itemsRes.ok) {
        if (itemsRes.status === 403 || itemsRes.status === 401) {
          throw new AppError(
            "YOUTUBE_PLAYLIST_FORBIDDEN",
            "Cannot access playlist items. Connect YouTube OAuth for private playlists or verify API quota.",
            itemsRes.status
          );
        }
        throw new AppError("YOUTUBE_API_ERROR", `Failed to fetch playlist items (${itemsRes.status}).`, 502);
      }

      const itemsJson = (await itemsRes.json()) as {
        nextPageToken?: string;
        pageInfo?: { totalResults?: number };
        items?: RawPlaylistItem[];
      };

      totalResults = itemsJson.pageInfo?.totalResults ?? totalResults;
      if (itemsJson.items) {
        rawItems.push(...itemsJson.items);
      }
      nextPageToken = itemsJson.nextPageToken;
    } while (nextPageToken);

    // 3. Batch fetch video durations & embeddability in chunks of 50
    const videoIds = Array.from(
      new Set(
        rawItems
          .map((i) => i.snippet?.resourceId?.videoId)
          .filter((id): id is string => Boolean(id))
      )
    );

    const videoDetailsMap = new Map<
      string,
      {
        title?: string;
        description?: string;
        durationSeconds: number;
        thumbnailUrl?: string;
        privacyStatus?: string;
        embeddable: boolean;
      }
    >();

    for (let idx = 0; idx < videoIds.length; idx += 50) {
      const chunk = videoIds.slice(idx, idx + 50);
      const vidUrl = new URL("https://www.googleapis.com/youtube/v3/videos");
      vidUrl.searchParams.set("part", "snippet,contentDetails,status");
      vidUrl.searchParams.set("id", chunk.join(","));
      if (!context?.accessToken && apiKey) {
        vidUrl.searchParams.set("key", apiKey);
      }

      const vidRes = await fetch(vidUrl.toString(), { headers: buildAuthHeaders(context) });
      if (vidRes.ok) {
        const vidJson = (await vidRes.json()) as {
          items?: Array<{
            id: string;
            snippet?: {
              title?: string;
              description?: string;
              thumbnails?: { high?: { url?: string }; medium?: { url?: string } };
            };
            contentDetails?: { duration?: string };
            status?: { privacyStatus?: string; embeddable?: boolean };
          }>;
        };
        for (const v of vidJson.items ?? []) {
          videoDetailsMap.set(v.id, {
            title: v.snippet?.title,
            description: v.snippet?.description,
            durationSeconds: parseIso8601DurationSeconds(v.contentDetails?.duration),
            thumbnailUrl: v.snippet?.thumbnails?.high?.url || v.snippet?.thumbnails?.medium?.url,
            privacyStatus: v.status?.privacyStatus,
            embeddable: v.status?.embeddable !== false,
          });
        }
      }
    }

    // 4. Preserve original order & identify unavailable/deleted/private videos
    const sorted = [...rawItems].sort(
      (a, b) => (a.snippet?.position ?? 0) - (b.snippet?.position ?? 0)
    );

    const mappedItems: ImportedPlaylistItem[] = sorted.map((item, index) => {
      const videoId = item.snippet?.resourceId?.videoId || "";
      const rawTitle = item.snippet?.title || `Lesson ${index + 1}`;
      const details = videoId ? videoDetailsMap.get(videoId) : undefined;
      const itemPrivacy = item.status?.privacyStatus || details?.privacyStatus;

      let availabilityStatus: ImportedPlaylistItem["availabilityStatus"] = "AVAILABLE";
      let unavailableReason: string | undefined;

      if (rawTitle === "Deleted video" || (!details && itemPrivacy === "privacyStatusUnspecified")) {
        availabilityStatus = "DELETED";
        unavailableReason = "Video was deleted from YouTube.";
      } else if (rawTitle === "Private video" || itemPrivacy === "private") {
        availabilityStatus = context?.accessToken && details ? "AVAILABLE" : "PRIVATE";
        if (availabilityStatus === "PRIVATE") {
          unavailableReason = "Video is private and cannot be played by students.";
        }
      } else if (!videoId || !details) {
        availabilityStatus = "UNAVAILABLE";
        unavailableReason = "Video metadata unavailable on YouTube.";
      } else if (!details.embeddable) {
        availabilityStatus = "RESTRICTED";
        unavailableReason = "Owner disabled embedding for this video.";
      }

      const durationSeconds = details?.durationSeconds ?? 0;
      const durationMinutes = durationSeconds > 0 ? Math.max(1, Math.round(durationSeconds / 60)) : 5;

      return {
        position: item.snippet?.position ?? index,
        videoId,
        title: details?.title || rawTitle,
        description: details?.description || item.snippet?.description || "",
        durationMinutes,
        durationSeconds,
        thumbnailUrl:
          details?.thumbnailUrl ||
          item.snippet?.thumbnails?.high?.url ||
          item.snippet?.thumbnails?.medium?.url,
        canonicalUrl: videoId ? `https://www.youtube.com/watch?v=${videoId}` : "",
        embedUrl: videoId
          ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?rel=0`
          : "",
        availabilityStatus,
        unavailableReason,
      };
    });

    // Do not invent chapter titles: place all lessons in a clean default section
    const availableCount = mappedItems.filter((i) => i.availabilityStatus === "AVAILABLE").length;
    const unavailableCount = mappedItems.length - availableCount;

    const playlistThumb =
      playlist.snippet?.thumbnails?.high?.url ||
      playlist.snippet?.thumbnails?.medium?.url ||
      playlist.snippet?.thumbnails?.default?.url ||
      mappedItems.find((i) => i.thumbnailUrl)?.thumbnailUrl;

    return {
      provider: "YOUTUBE",
      playlistId,
      playlistUrl: `https://www.youtube.com/playlist?list=${playlistId}`,
      title: playlist.snippet?.title || "Imported YouTube Course",
      description:
        playlist.snippet?.description?.trim() ||
        `Imported from YouTube playlist (${mappedItems.length} videos).`,
      thumbnailUrl: playlistThumb,
      channelTitle: playlist.snippet?.channelTitle,
      totalItemsReported: totalResults || mappedItems.length,
      availableCount,
      unavailableCount,
      items: mappedItems,
      derivedSections: [
        {
          title: playlist.snippet?.title ? `${playlist.snippet.title} — Lessons` : "Course Lessons",
          items: mappedItems,
        },
      ],
    };
  }

  async refreshMetadata(rawUrl: string, context?: VideoProviderContext) {
    return this.fetchMetadata(rawUrl, context);
  }
}
