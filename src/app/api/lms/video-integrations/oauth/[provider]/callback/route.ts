import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { saveCreatorOAuthIntegration } from "@/server/services/video-integration.service";

export async function GET(
  request: Request,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider } = await context.params;
  const normalized = provider.toLowerCase();
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || url.origin || "http://localhost:3000";

  const cookieStore = await cookies();
  const rawCookie = cookieStore.get("startify_video_oauth")?.value;
  cookieStore.delete("startify_video_oauth");

  if (!rawCookie || !code || !state) {
    return NextResponse.redirect(`${appUrl}/dashboard/courses?video_oauth_error=missing_state`);
  }

  let parsedCookie: { state: string; businessId: string; userId: string; provider: string };
  try {
    parsedCookie = JSON.parse(rawCookie);
  } catch {
    return NextResponse.redirect(`${appUrl}/dashboard/courses?video_oauth_error=invalid_state`);
  }

  if (parsedCookie.state !== state || parsedCookie.provider !== normalized) {
    return NextResponse.redirect(
      `${appUrl}/u/${parsedCookie.userId}/dashboard/courses?video_oauth_error=state_mismatch`
    );
  }

  const callbackUri = `${appUrl}/api/lms/video-integrations/oauth/${normalized}/callback`;
  const successUrl = `${appUrl}/u/${parsedCookie.userId}/dashboard/courses?video_oauth_connected=${normalized}`;
  const failUrl = `${appUrl}/u/${parsedCookie.userId}/dashboard/courses?video_oauth_error=token_exchange_failed`;

  try {
    if (normalized === "youtube" || normalized === "google_drive") {
      const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          client_id: process.env.GOOGLE_CLIENT_ID || "",
          client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
          redirect_uri: callbackUri,
          grant_type: "authorization_code",
        }),
      });
      if (!tokenRes.ok) return NextResponse.redirect(failUrl);
      const tokens = (await tokenRes.json()) as {
        access_token: string;
        refresh_token?: string;
        expires_in?: number;
        scope?: string;
      };
      await saveCreatorOAuthIntegration({
        businessId: parsedCookie.businessId,
        actorId: parsedCookie.userId,
        provider: normalized === "youtube" ? "YOUTUBE" : "GOOGLE_DRIVE",
        accountLabel: normalized === "youtube" ? "YouTube OAuth Account" : "Google Drive OAuth Account",
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        expiresInSeconds: tokens.expires_in,
        scopes: tokens.scope ? tokens.scope.split(" ") : [],
      });
      return NextResponse.redirect(successUrl);
    }

    if (normalized === "vimeo") {
      const basic = Buffer.from(
        `${process.env.VIMEO_CLIENT_ID || ""}:${process.env.VIMEO_CLIENT_SECRET || ""}`
      ).toString("base64");
      const tokenRes = await fetch("https://api.vimeo.com/oauth/access_token", {
        method: "POST",
        headers: {
          Authorization: `Basic ${basic}`,
          "Content-Type": "application/json",
          Accept: "application/vnd.vimeo.*+json;version=3.4",
        },
        body: JSON.stringify({
          grant_type: "authorization_code",
          code,
          redirect_uri: callbackUri,
        }),
      });
      if (!tokenRes.ok) return NextResponse.redirect(failUrl);
      const data = (await tokenRes.json()) as {
        access_token: string;
        scope?: string;
        user?: { name?: string; uri?: string };
      };
      await saveCreatorOAuthIntegration({
        businessId: parsedCookie.businessId,
        actorId: parsedCookie.userId,
        provider: "VIMEO",
        accountLabel: data.user?.name || "Vimeo Account",
        externalAccountId: data.user?.uri,
        accessToken: data.access_token,
        scopes: data.scope ? data.scope.split(" ") : [],
        publicConfig: data.user?.uri ? { userUri: data.user.uri } : undefined,
      });
      return NextResponse.redirect(successUrl);
    }

    if (normalized === "dropbox") {
      const tokenRes = await fetch("https://api.dropboxapi.com/oauth2/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code,
          grant_type: "authorization_code",
          client_id: process.env.DROPBOX_CLIENT_ID || "",
          client_secret: process.env.DROPBOX_CLIENT_SECRET || "",
          redirect_uri: callbackUri,
        }),
      });
      if (!tokenRes.ok) return NextResponse.redirect(failUrl);
      const data = (await tokenRes.json()) as {
        access_token: string;
        refresh_token?: string;
        expires_in?: number;
        account_id?: string;
        scope?: string;
      };
      await saveCreatorOAuthIntegration({
        businessId: parsedCookie.businessId,
        actorId: parsedCookie.userId,
        provider: "DROPBOX",
        accountLabel: "Dropbox Account",
        externalAccountId: data.account_id,
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
        expiresInSeconds: data.expires_in,
        scopes: data.scope ? data.scope.split(" ") : [],
      });
      return NextResponse.redirect(successUrl);
    }

    return NextResponse.redirect(failUrl);
  } catch {
    return NextResponse.redirect(failUrl);
  }
}
