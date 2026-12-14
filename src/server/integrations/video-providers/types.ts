import type { VideoProvider } from "@/server/models/lms.model";

export interface VideoProviderContext {
  businessId?: string;
  accessToken?: string;
  apiKey?: string;
  imagekitConfig?: {
    urlEndpoint: string;
    publicKey?: string;
    privateKey?: string;
  };
  allowedEmbedOrigin?: string;
}

export interface VideoUrlValidationResult {
  valid: boolean;
  provider: VideoProvider;
  resourceId: string;
  privacyHash?: string;
  normalizedUrl: string;
  error?: string;
}

export interface VideoMetadataResult {
  provider: VideoProvider;
  resourceId: string;
  privacyHash?: string;
  title?: string;
  description?: string;
  thumbnailUrl?: string;
  durationMinutes?: number;
  durationSeconds?: number;
  availabilityStatus: "AVAILABLE" | "UNAVAILABLE" | "DELETED" | "PRIVATE" | "RESTRICTED" | "UNKNOWN";
  embeddable: boolean;
  error?: string;
  rawMetadata?: Record<string, unknown>;
}

export interface SafeEmbedConfig {
  provider: VideoProvider;
  mode: "IFRAME" | "VIDEO" | "NONE";
  embedUrl: string | null;
  allowlistDomain?: string;
  posterUrl?: string;
  aspectRatio: "16:9";
  controls: boolean;
  warning?: string;
  error?: string;
}

export interface ImportedPlaylistItem {
  position: number;
  videoId: string;
  title: string;
  description: string;
  durationMinutes: number;
  durationSeconds: number;
  thumbnailUrl?: string;
  canonicalUrl: string;
  embedUrl: string;
  availabilityStatus: "AVAILABLE" | "UNAVAILABLE" | "DELETED" | "PRIVATE" | "RESTRICTED";
  unavailableReason?: string;
}

export interface ImportedPlaylistResult {
  provider: "YOUTUBE";
  playlistId: string;
  playlistUrl: string;
  title: string;
  description: string;
  thumbnailUrl?: string;
  channelTitle?: string;
  totalItemsReported: number;
  availableCount: number;
  unavailableCount: number;
  items: ImportedPlaylistItem[];
  derivedSections: Array<{
    title: string;
    items: ImportedPlaylistItem[];
  }>;
}

export interface VideoProviderAdapter {
  readonly provider: VideoProvider;
  validateUrl(rawUrl: string, context?: VideoProviderContext): VideoUrlValidationResult;
  extractResourceId(rawUrl: string): { resourceId: string; privacyHash?: string } | null;
  fetchMetadata(rawUrl: string, context?: VideoProviderContext): Promise<VideoMetadataResult>;
  generateEmbedConfig(params: {
    rawUrl?: string;
    resourceId?: string;
    privacyHash?: string;
    thumbnailUrl?: string;
    context?: VideoProviderContext;
  }): SafeEmbedConfig;
  validatePlaybackAccess(
    rawUrl: string,
    context?: VideoProviderContext
  ): Promise<{ accessible: boolean; availabilityStatus: VideoMetadataResult["availabilityStatus"]; reason?: string }>;
  importPlaylist?(rawUrl: string, context?: VideoProviderContext): Promise<ImportedPlaylistResult>;
  refreshMetadata?(rawUrl: string, context?: VideoProviderContext): Promise<VideoMetadataResult>;
}
