import { Types } from "mongoose";
import { connectDB } from "@/server/db/mongoose";
import {
  buildSafeEmbedConfigForLesson,
  detectAndValidateVideoUrl,
  getVideoProviderAdapter,
} from "@/server/integrations/video-providers/registry";
import type { VideoProviderContext } from "@/server/integrations/video-providers/types";
import { YouTubeVideoAdapter, extractYouTubePlaylistId } from "@/server/integrations/video-providers/youtube.adapter";
import {
  Course,
  CourseLesson,
  CourseSection,
  CreatorVideoIntegration,
  type ExternalVideoIntegrationProvider,
  type VideoProvider,
} from "@/server/models";
import { decryptSecret, encryptSecret } from "@/server/security/encryption";
import { AppError } from "@/server/security/http";
import { recordAuditLog } from "./audit.service";
import { assertPlanLimit } from "./entitlement.service";

function slugifyCourseTitle(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 80) || `course-${Date.now().toString(36)}`
  );
}

export async function listCreatorVideoIntegrations(businessId: string) {
  await connectDB();
  const docs = await CreatorVideoIntegration.find({
    businessId: new Types.ObjectId(businessId),
  }).lean();

  const map = new Map(docs.map((d) => [d.provider, d]));
  const providers: ExternalVideoIntegrationProvider[] = [
    "YOUTUBE",
    "VIMEO",
    "GOOGLE_DRIVE",
    "DROPBOX",
    "IMAGEKIT",
  ];

  return providers.map((provider) => {
    const doc = map.get(provider);
    if (!doc) {
      return {
        provider,
        status: "DISCONNECTED" as const,
        accountLabel: "",
        publicConfig: {},
        oauthConfigured: isOAuthConfiguredForProvider(provider),
      };
    }
    return {
      id: doc._id.toString(),
      provider: doc.provider,
      status: doc.status,
      accountLabel: doc.accountLabel || "",
      externalAccountId: doc.externalAccountId,
      publicConfig: doc.publicConfig || {},
      scopes: doc.scopes || [],
      lastVerifiedAt: doc.lastVerifiedAt,
      lastError: doc.lastError,
      oauthConfigured: isOAuthConfiguredForProvider(provider),
    };
  });
}

export function isOAuthConfiguredForProvider(provider: ExternalVideoIntegrationProvider): boolean {
  if (provider === "YOUTUBE" || provider === "GOOGLE_DRIVE") {
    return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
  }
  if (provider === "VIMEO") {
    return Boolean(process.env.VIMEO_CLIENT_ID && process.env.VIMEO_CLIENT_SECRET);
  }
  if (provider === "DROPBOX") {
    return Boolean(process.env.DROPBOX_CLIENT_ID && process.env.DROPBOX_CLIENT_SECRET);
  }
  return true; // IMAGEKIT uses creator-provided keys
}

export async function getBusinessVideoContext(
  businessId: string,
  provider: VideoProvider
): Promise<VideoProviderContext> {
  await connectDB();
  if (
    provider !== "YOUTUBE" &&
    provider !== "VIMEO" &&
    provider !== "GOOGLE_DRIVE" &&
    provider !== "DROPBOX" &&
    provider !== "IMAGEKIT"
  ) {
    return { businessId };
  }

  const integration = await CreatorVideoIntegration.findOne({
    businessId: new Types.ObjectId(businessId),
    provider,
    status: "CONNECTED",
  })
    .select("+accessTokenEncrypted +refreshTokenEncrypted +privateKeyEncrypted")
    .lean();

  if (!integration) {
    return { businessId };
  }

  if (provider === "IMAGEKIT") {
    return {
      businessId,
      imagekitConfig: integration.publicConfig?.urlEndpoint
        ? {
            urlEndpoint: integration.publicConfig.urlEndpoint,
            publicKey: integration.publicConfig.publicKey,
            privateKey: decryptSecret(integration.privateKeyEncrypted),
          }
        : undefined,
    };
  }

  let accessToken = decryptSecret(integration.accessTokenEncrypted);
  const refreshToken = decryptSecret(integration.refreshTokenEncrypted);

  // Refresh Google OAuth token if expired
  if (
    (provider === "YOUTUBE" || provider === "GOOGLE_DRIVE") &&
    refreshToken &&
    integration.tokenExpiresAt &&
    new Date(integration.tokenExpiresAt).getTime() <= Date.now() + 60_000 &&
    process.env.GOOGLE_CLIENT_ID &&
    process.env.GOOGLE_CLIENT_SECRET
  ) {
    try {
      const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: process.env.GOOGLE_CLIENT_ID,
          client_secret: process.env.GOOGLE_CLIENT_SECRET,
          refresh_token: refreshToken,
          grant_type: "refresh_token",
        }),
      });
      if (tokenRes.ok) {
        const json = (await tokenRes.json()) as { access_token?: string; expires_in?: number };
        if (json.access_token) {
          accessToken = json.access_token;
          await CreatorVideoIntegration.findByIdAndUpdate(integration._id, {
            $set: {
              accessTokenEncrypted: encryptSecret(json.access_token),
              tokenExpiresAt: json.expires_in
                ? new Date(Date.now() + json.expires_in * 1000)
                : undefined,
            },
          });
        }
      }
    } catch {
      // keep existing token if refresh fails
    }
  }

  return {
    businessId,
    accessToken: accessToken || undefined,
  };
}

export async function saveCreatorImageKitIntegration(params: {
  businessId: string;
  actorId: string;
  urlEndpoint: string;
  publicKey: string;
  privateKey?: string;
  accountLabel?: string;
}) {
  await connectDB();
  let parsed: URL;
  try {
    parsed = new URL(params.urlEndpoint.trim());
  } catch {
    throw new AppError("INVALID_URL", "Invalid ImageKit URL endpoint.", 400);
  }
  if (parsed.protocol !== "https:" || !parsed.hostname.toLowerCase().endsWith("imagekit.io")) {
    throw new AppError("INVALID_URL", "ImageKit URL endpoint must be an https://ik.imagekit.io/... URL.", 400);
  }

  const bId = new Types.ObjectId(params.businessId);
  const existing = await CreatorVideoIntegration.findOne({
    businessId: bId,
    provider: "IMAGEKIT",
  }).select("+privateKeyEncrypted");

  if (!existing && !params.privateKey?.trim()) {
    throw new AppError("MISSING_KEY", "Creator ImageKit private key is required.", 400);
  }

  const doc = await CreatorVideoIntegration.findOneAndUpdate(
    { businessId: bId, provider: "IMAGEKIT" },
    {
      $set: {
        status: "CONNECTED",
        accountLabel: params.accountLabel?.trim() || parsed.pathname.replace(/\//g, "") || "Creator ImageKit",
        publicConfig: {
          urlEndpoint: params.urlEndpoint.trim().replace(/\/+$/, ""),
          publicKey: params.publicKey.trim(),
        },
        ...(params.privateKey?.trim()
          ? { privateKeyEncrypted: encryptSecret(params.privateKey.trim()) }
          : {}),
        lastVerifiedAt: new Date(),
        lastError: undefined,
      },
    },
    { upsert: true, returnDocument: "after" }
  );

  await recordAuditLog({
    businessId: params.businessId,
    actorId: params.actorId,
    action: "LMS_VIDEO_INTEGRATION_CONNECTED",
    resourceType: "CreatorVideoIntegration",
    resourceId: doc._id.toString(),
    metadata: { provider: "IMAGEKIT", urlEndpoint: params.urlEndpoint.trim() },
  });

  return {
    id: doc._id.toString(),
    provider: doc.provider,
    status: doc.status,
    accountLabel: doc.accountLabel,
    publicConfig: doc.publicConfig,
  };
}

export async function saveCreatorOAuthIntegration(params: {
  businessId: string;
  actorId: string;
  provider: Exclude<ExternalVideoIntegrationProvider, "IMAGEKIT">;
  accountLabel?: string;
  externalAccountId?: string;
  accessToken: string;
  refreshToken?: string;
  expiresInSeconds?: number;
  scopes?: string[];
  publicConfig?: Record<string, string>;
}) {
  await connectDB();
  const bId = new Types.ObjectId(params.businessId);
  const doc = await CreatorVideoIntegration.findOneAndUpdate(
    { businessId: bId, provider: params.provider },
    {
      $set: {
        status: "CONNECTED",
        accountLabel: params.accountLabel || params.provider,
        externalAccountId: params.externalAccountId,
        publicConfig: params.publicConfig,
        accessTokenEncrypted: encryptSecret(params.accessToken),
        ...(params.refreshToken ? { refreshTokenEncrypted: encryptSecret(params.refreshToken) } : {}),
        tokenExpiresAt: params.expiresInSeconds
          ? new Date(Date.now() + params.expiresInSeconds * 1000)
          : undefined,
        scopes: params.scopes ?? [],
        lastVerifiedAt: new Date(),
        lastError: undefined,
      },
    },
    { upsert: true, returnDocument: "after" }
  );

  await recordAuditLog({
    businessId: params.businessId,
    actorId: params.actorId,
    action: "LMS_VIDEO_INTEGRATION_CONNECTED",
    resourceType: "CreatorVideoIntegration",
    resourceId: doc._id.toString(),
    metadata: { provider: params.provider },
  });

  return { id: doc._id.toString(), provider: doc.provider, status: doc.status };
}

export async function disconnectCreatorVideoIntegration(
  businessId: string,
  actorId: string,
  provider: ExternalVideoIntegrationProvider
) {
  await connectDB();
  await CreatorVideoIntegration.findOneAndDelete({
    businessId: new Types.ObjectId(businessId),
    provider,
  });
  await recordAuditLog({
    businessId,
    actorId,
    action: "LMS_VIDEO_INTEGRATION_DISCONNECTED",
    resourceType: "CreatorVideoIntegration",
    metadata: { provider },
  });
  return { disconnected: true };
}

export async function inspectExternalVideoUrl(params: {
  businessId: string;
  provider?: VideoProvider;
  url: string;
}) {
  await connectDB();
  const detected = detectAndValidateVideoUrl(params.url, params.provider);
  const context = await getBusinessVideoContext(params.businessId, detected.provider);

  // Re-validate against creator's ImageKit endpoint if applicable
  if (detected.provider === "IMAGEKIT") {
    detectAndValidateVideoUrl(params.url, "IMAGEKIT", context);
  }

  const adapter = getVideoProviderAdapter(detected.provider);
  if (!adapter) {
    const embedConfig = buildSafeEmbedConfigForLesson({
      provider: detected.provider,
      videoUrl: detected.normalizedUrl,
      context,
    });
    return {
      ...detected,
      metadata: {
        provider: detected.provider,
        resourceId: detected.resourceId || "",
        availabilityStatus: "AVAILABLE" as const,
        embeddable: true,
      },
      embedConfig,
    };
  }

  const metadata = await adapter.fetchMetadata(detected.normalizedUrl, context);
  const embedConfig = adapter.generateEmbedConfig({
    rawUrl: detected.normalizedUrl,
    resourceId: metadata.resourceId || detected.resourceId,
    privacyHash: metadata.privacyHash || detected.privacyHash,
    thumbnailUrl: metadata.thumbnailUrl,
    context,
  });

  return {
    ...detected,
    metadata,
    embedConfig,
  };
}

export async function previewYouTubePlaylistImport(businessId: string, playlistUrl: string) {
  await connectDB();
  const playlistId = extractYouTubePlaylistId(playlistUrl);
  if (!playlistId) {
    throw new AppError(
      "INVALID_PLAYLIST_URL",
      "Enter a valid YouTube playlist URL (e.g. https://www.youtube.com/playlist?list=PL... or video URL with &list=...).",
      400
    );
  }

  const existingCourse = await Course.findOne({
    businessId: new Types.ObjectId(businessId),
    importSource: "YOUTUBE_PLAYLIST",
    importExternalId: playlistId,
  })
    .select("title status")
    .lean();

  const context = await getBusinessVideoContext(businessId, "YOUTUBE");
  const adapter = new YouTubeVideoAdapter();
  const imported = await adapter.importPlaylist(playlistUrl, context);

  return {
    ...imported,
    alreadyImportedCourse: existingCourse
      ? { id: existingCourse._id.toString(), title: existingCourse.title, status: existingCourse.status }
      : null,
  };
}

export interface CommitYouTubePlaylistInput {
  playlistId: string;
  title: string;
  description: string;
  thumbnailUrl?: string;
  instructorName: string;
  category?: string;
  level?: "Beginner" | "Intermediate" | "Advanced";
  sections: Array<{
    title: string;
    lessons: Array<{
      videoId: string;
      title: string;
      description?: string;
      durationMinutes: number;
      canonicalUrl: string;
      embedUrl: string;
      thumbnailUrl?: string;
      availabilityStatus: "AVAILABLE" | "UNAVAILABLE" | "DELETED" | "PRIVATE" | "RESTRICTED";
      isFreePreview?: boolean;
      isVisible?: boolean;
    }>;
  }>;
}

/**
 * Retry-safe & idempotent YouTube playlist -> Draft Course creation.
 * Never duplicates courses/lessons on repeated submission and never auto-publishes or sets a price!
 */
export async function commitYouTubePlaylistImport(
  businessId: string,
  actorId: string,
  input: CommitYouTubePlaylistInput
) {
  await connectDB();
  const bId = new Types.ObjectId(businessId);

  const existing = await Course.findOne({
    businessId: bId,
    importSource: "YOUTUBE_PLAYLIST",
    importExternalId: input.playlistId,
  }).lean();

  if (existing) {
    return {
      course: { ...existing, id: existing._id.toString() },
      duplicate: true,
    };
  }

  await assertPlanLimit(businessId, "courses");

  const baseSlug = slugifyCourseTitle(input.title);
  let slug = baseSlug;
  let suffix = 1;
  while (await Course.exists({ businessId: bId, slug })) {
    suffix += 1;
    slug = `${baseSlug}-${suffix}`;
  }

  let course;
  try {
    course = await Course.create({
      businessId: bId,
      title: input.title.trim(),
      slug,
      description: input.description.trim(),
      thumbnailUrl: input.thumbnailUrl?.trim() || undefined,
      instructorName: input.instructorName.trim(),
      priceMinor: 0, // Never auto-set price without creator's approval
      currency: "INR",
      level: input.level ?? "Beginner",
      category: input.category?.trim() || "General",
      status: "DRAFT", // Always starts as DRAFT for creator review before publishing
      importSource: "YOUTUBE_PLAYLIST",
      importExternalId: input.playlistId,
      importProvider: "YOUTUBE",
      importedAt: new Date(),
    });
  } catch (err) {
    if (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      (err as { code?: number }).code === 11000
    ) {
      const winner = await Course.findOne({
        businessId: bId,
        importSource: "YOUTUBE_PLAYLIST",
        importExternalId: input.playlistId,
      }).lean();
      if (winner) {
        return { course: { ...winner, id: winner._id.toString() }, duplicate: true };
      }
    }
    throw err;
  }

  let totalLessons = 0;
  let totalDurationMinutes = 0;

  for (let sIdx = 0; sIdx < input.sections.length; sIdx++) {
    const secInput = input.sections[sIdx];
    if (!secInput.lessons || secInput.lessons.length === 0) continue;

    const section = await CourseSection.create({
      businessId: bId,
      courseId: course._id,
      title: secInput.title.trim() || `Section ${sIdx + 1}`,
      order: sIdx,
    });

    for (let lIdx = 0; lIdx < secInput.lessons.length; lIdx++) {
      const lesInput = secInput.lessons[lIdx];
      const dur = Math.max(0, Math.round(lesInput.durationMinutes || 5));
      totalLessons += 1;
      totalDurationMinutes += dur;

      await CourseLesson.create({
        businessId: bId,
        courseId: course._id,
        sectionId: section._id,
        title: lesInput.title.trim() || `Lesson ${lIdx + 1}`,
        description: lesInput.description?.trim() || undefined,
        order: lIdx,
        durationMinutes: dur,
        isFreePreview: Boolean(lesInput.isFreePreview),
        isVisible: lesInput.isVisible !== false,
        videoUrl: lesInput.canonicalUrl || undefined,
        videoProvider: "YOUTUBE",
        videoResourceId: lesInput.videoId || undefined,
        videoEmbedUrl: lesInput.embedUrl || undefined,
        videoThumbnailUrl: lesInput.thumbnailUrl || undefined,
        videoAvailabilityStatus: lesInput.availabilityStatus,
        importExternalId: `${input.playlistId}:${lesInput.videoId || lIdx}`,
      });
    }
  }

  course.totalLessons = totalLessons;
  course.totalDurationMinutes = totalDurationMinutes;
  await course.save();

  await recordAuditLog({
    businessId,
    actorId,
    action: "LMS_YOUTUBE_PLAYLIST_IMPORTED",
    resourceType: "Course",
    resourceId: course._id.toString(),
    metadata: { playlistId: input.playlistId, totalLessons },
  });

  return {
    course: { ...course.toObject(), id: course._id.toString() },
    duplicate: false,
  };
}
