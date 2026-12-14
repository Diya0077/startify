import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import { Course, CourseEnrollment, CourseLesson } from "@/server/models";
import { DropboxVideoAdapter } from "@/server/integrations/video-providers/dropbox.adapter";
import { GoogleDriveVideoAdapter } from "@/server/integrations/video-providers/google-drive.adapter";
import { ImageKitVideoAdapter } from "@/server/integrations/video-providers/imagekit.adapter";
import {
  buildSafeEmbedConfigForLesson,
  detectAndValidateVideoUrl,
} from "@/server/integrations/video-providers/registry";
import { VimeoVideoAdapter } from "@/server/integrations/video-providers/vimeo.adapter";
import { YouTubeVideoAdapter } from "@/server/integrations/video-providers/youtube.adapter";
import { deriveFallbackEmbedConfig } from "@/components/lms/unified-video-player";
import { registerUser } from "@/server/services/auth.service";
import {
  createBusinessCourse,
  enrollFreeCourse,
  getProtectedCoursePlayerData,
  toggleLessonCompletion,
  upsertCourseLesson,
  upsertCourseSection,
} from "@/server/services/lms.service";
import {
  commitYouTubePlaylistImport,
  previewYouTubePlaylistImport,
  saveCreatorImageKitIntegration,
} from "@/server/services/video-integration.service";
import { createBusinessWorkspace } from "@/server/services/workspace.service";

const originalFetch = globalThis.fetch;

describe("External Video Integrations, YouTube Playlist Import & Course Player Security", () => {
  beforeEach(() => {
    process.env.YOUTUBE_API_KEY = "test_youtube_api_key";
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("imports a paginated YouTube playlist (including unlisted & deleted/unavailable videos) idempotently into a Draft course", async () => {
    const owner = await registerUser({
      name: "YT Creator",
      email: "yt@creator.in",
      password: "Password123",
    });
    const biz = await createBusinessWorkspace({
      userId: owner.user.id,
      name: "YT Coding Hub",
      industry: "COACHING",
    });

    // Mock YouTube Data API v3: playlists, paginated playlistItems (page 1 & page 2), videos
    globalThis.fetch = vi.fn(async (input) => {
      const url = typeof input === "string" ? input : input.toString();

      if (url.includes("/youtube/v3/playlists")) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: "PL_TEST_1234567890",
                snippet: {
                  title: "Next.js 16 Complete Bootcamp",
                  description: "Full playlist from YouTube",
                  channelTitle: "Startify Academy",
                  thumbnails: { high: { url: "https://i.ytimg.com/vi/vid1/hqdefault.jpg" } },
                },
                status: { privacyStatus: "unlisted" },
              },
            ],
          }),
          { status: 200 }
        );
      }

      if (url.includes("/youtube/v3/playlistItems") && !url.includes("pageToken=PAGE2")) {
        return new Response(
          JSON.stringify({
            nextPageToken: "PAGE2",
            pageInfo: { totalResults: 4 },
            items: [
              {
                snippet: {
                  title: "Lesson 1: Architecture",
                  position: 0,
                  resourceId: { videoId: "vid_aaa_001" },
                },
                status: { privacyStatus: "unlisted" },
              },
              {
                snippet: {
                  title: "Deleted video",
                  position: 1,
                  resourceId: { videoId: "vid_del_002" },
                },
                status: { privacyStatus: "privacyStatusUnspecified" },
              },
            ],
          }),
          { status: 200 }
        );
      }

      if (url.includes("/youtube/v3/playlistItems") && url.includes("pageToken=PAGE2")) {
        return new Response(
          JSON.stringify({
            pageInfo: { totalResults: 4 },
            items: [
              {
                snippet: {
                  title: "Lesson 3: Unlisted Deep Dive",
                  position: 2,
                  resourceId: { videoId: "vid_bbb_003" },
                },
                status: { privacyStatus: "unlisted" },
              },
              {
                snippet: {
                  title: "Private video",
                  position: 3,
                  resourceId: { videoId: "vid_prv_004" },
                },
                status: { privacyStatus: "private" },
              },
            ],
          }),
          { status: 200 }
        );
      }

      if (url.includes("/youtube/v3/videos")) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: "vid_aaa_001",
                snippet: {
                  title: "Lesson 1: Architecture",
                  description: "Intro architecture",
                  thumbnails: { high: { url: "https://i.ytimg.com/vi/vid_aaa_001/hqdefault.jpg" } },
                },
                contentDetails: { duration: "PT12M30S" },
                status: { privacyStatus: "unlisted", embeddable: true },
              },
              {
                id: "vid_bbb_003",
                snippet: {
                  title: "Lesson 3: Unlisted Deep Dive",
                  description: "Advanced module",
                  thumbnails: { high: { url: "https://i.ytimg.com/vi/vid_bbb_003/hqdefault.jpg" } },
                },
                contentDetails: { duration: "PT25M00S" },
                status: { privacyStatus: "unlisted", embeddable: false }, // restricted embedding!
              },
            ],
          }),
          { status: 200 }
        );
      }

      return new Response("Not Found", { status: 404 });
    }) as typeof fetch;

    const preview = await previewYouTubePlaylistImport(
      biz.businessId,
      "https://www.youtube.com/playlist?list=PL_TEST_1234567890"
    );

    expect(preview.playlistId).toBe("PL_TEST_1234567890");
    expect(preview.items).toHaveLength(4);
    expect(preview.items[0].availabilityStatus).toBe("AVAILABLE");
    expect(preview.items[0].durationMinutes).toBe(13);
    expect(preview.items[1].availabilityStatus).toBe("DELETED");
    expect(preview.items[2].availabilityStatus).toBe("RESTRICTED");
    expect(preview.items[3].availabilityStatus).toBe("PRIVATE");

    const commitInput = {
      playlistId: preview.playlistId,
      title: preview.title,
      description: preview.description,
      thumbnailUrl: preview.thumbnailUrl,
      instructorName: "Prof. Startify",
      sections: preview.derivedSections.map((s) => ({
        title: s.title,
        lessons: s.items.map((i) => ({
          videoId: i.videoId,
          title: i.title,
          description: i.description,
          durationMinutes: i.durationMinutes,
          canonicalUrl: i.canonicalUrl,
          embedUrl: i.embedUrl,
          thumbnailUrl: i.thumbnailUrl,
          availabilityStatus: i.availabilityStatus,
          isVisible: true,
        })),
      })),
    };

    const firstImport = await commitYouTubePlaylistImport(biz.businessId, owner.user.id, commitInput);
    expect(firstImport.duplicate).toBe(false);
    expect(firstImport.course.status).toBe("DRAFT");
    expect(firstImport.course.priceMinor).toBe(0);
    expect(await CourseLesson.countDocuments({ courseId: new Types.ObjectId(firstImport.course.id) })).toBe(4);

    // Duplicate submission must NOT create duplicate course or lessons
    const secondImport = await commitYouTubePlaylistImport(biz.businessId, owner.user.id, commitInput);
    expect(secondImport.duplicate).toBe(true);
    expect(secondImport.course.id).toBe(firstImport.course.id);
    expect(await Course.countDocuments({ businessId: new Types.ObjectId(biz.businessId) })).toBe(1);
  });

  it("blocks private YouTube playlist import when OAuth is not connected", async () => {
    const owner = await registerUser({
      name: "Private YT",
      email: "private@yt.in",
      password: "Password123",
    });
    const biz = await createBusinessWorkspace({
      userId: owner.user.id,
      name: "Private YT Biz",
      industry: "COACHING",
    });

    globalThis.fetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          items: [
            {
              id: "PL_PRIVATE_987654321",
              snippet: { title: "Private Course" },
              status: { privacyStatus: "private" },
            },
          ],
        }),
        { status: 200 }
      )
    ) as typeof fetch;

    await expect(
      previewYouTubePlaylistImport(
        biz.businessId,
        "https://www.youtube.com/playlist?list=PL_PRIVATE_987654321"
      )
    ).rejects.toMatchObject({ code: "YOUTUBE_PRIVATE_PLAYLIST_OAUTH_REQUIRED" });
  });

  it("validates Vimeo unlisted privacy hashes, Vimeo restricted embeds, Google Drive permissions, Dropbox links, creator ImageKit, and rejects malicious URLs", async () => {
    // 1. Vimeo unlisted URL with privacy hash preserved
    const vimeo = new VimeoVideoAdapter();
    const vimeoVal = vimeo.validateUrl("https://vimeo.com/987654321/a1b2c3d4e5");
    expect(vimeoVal.valid).toBe(true);
    expect(vimeoVal.privacyHash).toBe("a1b2c3d4e5");
    const vimeoEmbed = vimeo.generateEmbedConfig({ rawUrl: vimeoVal.normalizedUrl });
    expect(vimeoEmbed.embedUrl).toBe("https://player.vimeo.com/video/987654321?h=a1b2c3d4e5");

    // Vimeo restricted embedding (403 from oEmbed)
    globalThis.fetch = vi.fn(async () => new Response("Forbidden", { status: 403 })) as typeof fetch;
    const vimeoRestricted = await vimeo.validatePlaybackAccess("https://vimeo.com/111222333");
    expect(vimeoRestricted.accessible).toBe(false);
    expect(vimeoRestricted.availabilityStatus).toBe("RESTRICTED");

    // 2. Google Drive inaccessible file
    const drive = new GoogleDriveVideoAdapter();
    globalThis.fetch = vi.fn(async () => new Response("Forbidden", { status: 403 })) as typeof fetch;
    const driveAccess = await drive.validatePlaybackAccess(
      "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view",
      { accessToken: "fake_drive_token" }
    );
    expect(driveAccess.accessible).toBe(false);
    expect(driveAccess.availabilityStatus).toBe("PRIVATE");
    expect(driveAccess.reason).toContain("sharing permissions");

    // 3. Dropbox invalid shared link & restricted link
    const dropbox = new DropboxVideoAdapter();
    expect(dropbox.validateUrl("https://evil.com/video.mp4").valid).toBe(false);
    const dbValid = dropbox.validateUrl("https://www.dropbox.com/s/abc123def456/lesson.mp4?dl=0");
    expect(dbValid.valid).toBe(true);
    expect(dropbox.generateEmbedConfig({ rawUrl: dbValid.normalizedUrl }).embedUrl).toContain("raw=1");

    globalThis.fetch = vi.fn(async () => new Response("Restricted", { status: 403 })) as typeof fetch;
    const dbRestricted = await dropbox.validatePlaybackAccess(dbValid.normalizedUrl, {
      accessToken: "fake_dbx_token",
    });
    expect(dbRestricted.accessible).toBe(false);
    expect(dbRestricted.availabilityStatus).toBe("RESTRICTED");

    // 4. ImageKit invalid URL vs creator-owned endpoint
    const ik = new ImageKitVideoAdapter();
    expect(ik.validateUrl("https://cdn.example.com/video.mp4").valid).toBe(false);
    const owner = await registerUser({
      name: "IK Creator",
      email: "ik@creator.in",
      password: "Password123",
    });
    const biz = await createBusinessWorkspace({
      userId: owner.user.id,
      name: "IK Academy",
      industry: "COACHING",
    });
    await saveCreatorImageKitIntegration({
      businessId: biz.businessId,
      actorId: owner.user.id,
      urlEndpoint: "https://ik.imagekit.io/creatorown",
      publicKey: "public_creator_123",
      privateKey: "private_creator_secret",
    });
    expect(
      ik.validateUrl("https://ik.imagekit.io/otheraccount/video.mp4", {
        imagekitConfig: { urlEndpoint: "https://ik.imagekit.io/creatorown" },
      }).valid
    ).toBe(false);
    const ikOk = ik.generateEmbedConfig({
      rawUrl: "https://ik.imagekit.io/creatorown/courses/intro.mp4",
      context: {
        imagekitConfig: {
          urlEndpoint: "https://ik.imagekit.io/creatorown",
          privateKey: "private_creator_secret",
        },
      },
    });
    expect(ikOk.embedUrl).toContain("ik-s=");
    expect(ikOk.posterUrl).toContain("ik-thumbnail.jpg");

    // 5. Unsupported URL & Malicious iframe URL
    expect(() => detectAndValidateVideoUrl("https://random-untrusted-host.xyz/video")).toThrow();
    expect(() => detectAndValidateVideoUrl('<iframe src="https://evil.com"></iframe>')).toThrow();
    expect(() => detectAndValidateVideoUrl("javascript:alert(1)")).toThrow();

    const blockedEmbed = buildSafeEmbedConfigForLesson({
      provider: "YOUTUBE",
      videoUrl: "javascript:alert(1)",
    });
    expect(blockedEmbed.mode).toBe("NONE");
    expect(blockedEmbed.embedUrl).toBeNull();
  });

  it("supports mixed providers in one course, preserves progress when switching providers, and enforces enrollment access", async () => {
    const owner = await registerUser({
      name: "Mixed Owner",
      email: "mixed@academy.in",
      password: "Password123",
    });
    const learner = await registerUser({
      name: "Mixed Learner",
      email: "mixed@student.in",
      password: "Password123",
      accountType: "LEARNER",
    });
    const biz = await createBusinessWorkspace({
      userId: owner.user.id,
      name: "Multi Provider Academy",
      industry: "COACHING",
    });

    const course = await createBusinessCourse(biz.businessId, owner.user.id, {
      title: "Multi-Provider Course",
      description: "Combines YouTube, Vimeo, Google Drive, Dropbox, and ImageKit.",
      instructorName: "Instructor",
      priceMinor: 0,
      status: "PUBLISHED",
    });
    const sec = await upsertCourseSection(biz.businessId, course.id, { title: "All Providers", order: 0 });

    const l1 = await upsertCourseLesson(biz.businessId, course.id, sec.id, {
      title: "YT Lesson",
      videoProvider: "YOUTUBE",
      videoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    });
    const l2 = await upsertCourseLesson(biz.businessId, course.id, sec.id, {
      title: "Vimeo Lesson",
      videoProvider: "VIMEO",
      videoUrl: "https://vimeo.com/123456789/hash999",
    });
    const l3 = await upsertCourseLesson(biz.businessId, course.id, sec.id, {
      title: "Drive Lesson",
      videoProvider: "GOOGLE_DRIVE",
      videoUrl: "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrSt/view",
    });
    const l4 = await upsertCourseLesson(biz.businessId, course.id, sec.id, {
      title: "Dropbox Lesson",
      videoProvider: "DROPBOX",
      videoUrl: "https://www.dropbox.com/s/xyz987abc/video.mp4?dl=0",
    });
    const l5 = await upsertCourseLesson(biz.businessId, course.id, sec.id, {
      title: "ImageKit Lesson",
      videoProvider: "IMAGEKIT",
      videoUrl: "https://ik.imagekit.io/creator1/demo.mp4",
    });

    expect([l1.videoProvider, l2.videoProvider, l3.videoProvider, l4.videoProvider, l5.videoProvider]).toEqual([
      "YOUTUBE",
      "VIMEO",
      "GOOGLE_DRIVE",
      "DROPBOX",
      "IMAGEKIT",
    ]);

    // Before enrollment: player rejects access
    await expect(getProtectedCoursePlayerData(learner.user.id, course.id)).rejects.toMatchObject({
      code: "ENROLLMENT_REQUIRED",
    });

    // Enroll & complete lesson 1
    await enrollFreeCourse(learner.user.id, course.id);
    await toggleLessonCompletion(learner.user.id, course.id, l1.id, true);

    // Switch lesson 1 from YouTube to Vimeo -> enrollment & completion preserved!
    await upsertCourseLesson(biz.businessId, course.id, sec.id, {
      lessonId: l1.id,
      title: "YT Lesson Moved to Vimeo",
      videoProvider: "VIMEO",
      videoUrl: "https://vimeo.com/999888777",
    });

    const player = await getProtectedCoursePlayerData(learner.user.id, course.id);
    expect(player.progress.completedLessonIds).toContain(l1.id);
    expect(player.sections[0].lessons[0].videoProvider).toBe("VIMEO");
    expect(player.sections[0].lessons[0].embedConfig.embedUrl).toBe(
      "https://player.vimeo.com/video/999888777"
    );
    expect(player.sections[0].lessons[2].embedConfig.embedUrl).toContain("drive.google.com/file/d/");
    expect(player.sections[0].lessons[3].embedConfig.embedUrl).toContain("raw=1");

    // Revoke / Refund enrollment -> player access denied
    await CourseEnrollment.updateOne(
      { courseId: new Types.ObjectId(course.id), learnerUserId: new Types.ObjectId(learner.user.id) },
      { $set: { status: "REFUNDED" } }
    );
    await expect(getProtectedCoursePlayerData(learner.user.id, course.id)).rejects.toMatchObject({
      code: "ENROLLMENT_REQUIRED",
    });
  });

  it("generates safe embed URLs for all YouTube video formats and standalone playlists without confusing playlist IDs for video IDs", () => {
    const yt = new YouTubeVideoAdapter();

    const cases = [
      {
        input: "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=12s",
        expected: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
      },
      {
        input: "https://youtu.be/dQw4w9WgXcQ",
        expected: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
      },
      {
        input: "https://www.youtube.com/embed/dQw4w9WgXcQ",
        expected: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
      },
      {
        input: "https://www.youtube.com/shorts/abcDEF12345",
        expected: "https://www.youtube-nocookie.com/embed/abcDEF12345",
      },
      {
        input: "https://www.youtube.com/live/liveID98765",
        expected: "https://www.youtube-nocookie.com/embed/liveID98765",
      },
      {
        input: "https://www.youtube.com/playlist?list=PL1234567890ABCDEF",
        expected: "https://www.youtube-nocookie.com/embed/videoseries?list=PL1234567890ABCDEF",
      },
    ];

    for (const c of cases) {
      const serverCfg = yt.generateEmbedConfig({ rawUrl: c.input });
      const clientCfg = deriveFallbackEmbedConfig("YOUTUBE", c.input);
      expect(serverCfg.mode).toBe("IFRAME");
      expect(serverCfg.embedUrl).toContain(c.expected);
      expect(clientCfg.mode).toBe("IFRAME");
      expect(clientCfg.embedUrl).toContain(c.expected);
    }

    // Playlist URL must never be treated as a single video ID
    const playlistOnly = yt.generateEmbedConfig({
      rawUrl: "https://www.youtube.com/playlist?list=PL1234567890ABCDEF",
    });
    expect(playlistOnly.embedUrl).not.toContain("/embed/PL1234567890ABCDEF");
    expect(playlistOnly.embedUrl).toContain("/embed/videoseries?list=PL1234567890ABCDEF");
  });
});
