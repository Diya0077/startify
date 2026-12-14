import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { requireTenantContext } from "@/server/auth/tenant";
import { generateSecureToken } from "@/server/security/crypto";
import { handleApiError } from "@/server/security/http";
import { createRequestId } from "@/server/security/logger";

type OAuthProviderSlug = "youtube" | "google_drive" | "vimeo" | "dropbox";

export async function GET(
  request: Request,
  context: { params: Promise<{ provider: string }> }
) {
  const requestId = createRequestId();
  try {
    const ctx = await requireTenantContext("services:write");
    const { provider } = await context.params;
    const normalized = provider.toLowerCase() as OAuthProviderSlug;
    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin || "http://localhost:3000";
    const fallbackRedirect = `${appUrl}/u/${ctx.userId}/dashboard/courses?video_oauth_error=`;

    const state = generateSecureToken(16);
    const cookieStore = await cookies();
    cookieStore.set(
      "startify_video_oauth",
      JSON.stringify({
        state,
        businessId: ctx.businessId,
        userId: ctx.userId,
        provider: normalized,
      }),
      {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 600,
        path: "/",
      }
    );

    const callbackUri = `${appUrl}/api/lms/video-integrations/oauth/${normalized}/callback`;

    if (normalized === "youtube" || normalized === "google_drive") {
      const clientId = process.env.GOOGLE_CLIENT_ID;
      if (!clientId) {
        return NextResponse.redirect(`${fallbackRedirect}google_oauth_not_configured`);
      }
      const scope =
        normalized === "youtube"
          ? "https://www.googleapis.com/auth/youtube.readonly"
          : "https://www.googleapis.com/auth/drive.readonly";

      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: callbackUri,
        response_type: "code",
        scope,
        access_type: "offline",
        prompt: "consent",
        state,
      });
      return NextResponse.redirect(
        `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
      );
    }

    if (normalized === "vimeo") {
      const clientId = process.env.VIMEO_CLIENT_ID;
      if (!clientId) {
        return NextResponse.redirect(`${fallbackRedirect}vimeo_oauth_not_configured`);
      }
      const params = new URLSearchParams({
        response_type: "code",
        client_id: clientId,
        redirect_uri: callbackUri,
        state,
        scope: "public private video_files",
      });
      return NextResponse.redirect(`https://api.vimeo.com/oauth/authorize?${params.toString()}`);
    }

    if (normalized === "dropbox") {
      const clientId = process.env.DROPBOX_CLIENT_ID;
      if (!clientId) {
        return NextResponse.redirect(`${fallbackRedirect}dropbox_oauth_not_configured`);
      }
      const params = new URLSearchParams({
        response_type: "code",
        client_id: clientId,
        redirect_uri: callbackUri,
        state,
        token_access_type: "offline",
      });
      return NextResponse.redirect(`https://www.dropbox.com/oauth2/authorize?${params.toString()}`);
    }

    return NextResponse.redirect(`${fallbackRedirect}unsupported_provider`);
  } catch (error) {
    return handleApiError(error, "/api/lms/video-integrations/oauth/[provider]", requestId);
  }
}
