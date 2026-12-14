import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { isPlatformAdminEmail, setSessionCookies } from "@/server/auth/session";
import { findOrCreateGoogleUser } from "@/server/services/auth.service";

export async function GET(request: NextRequest) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");

  const cookieStore = await cookies();
  const expectedState = cookieStore.get("startify_oauth_state")?.value;
  cookieStore.delete("startify_oauth_state");

  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(new URL("/sign-in?error=oauth_state_invalid", appUrl));
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(new URL("/sign-in?error=google_not_configured", appUrl));
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${appUrl}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(new URL("/sign-in?error=oauth_token_failed", appUrl));
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      return NextResponse.redirect(new URL("/sign-in?error=oauth_token_missing", appUrl));
    }

    const userRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });

    if (!userRes.ok) {
      return NextResponse.redirect(new URL("/sign-in?error=oauth_profile_failed", appUrl));
    }

    const profile = (await userRes.json()) as {
      sub: string;
      email: string;
      name: string;
      picture?: string;
    };

    const result = await findOrCreateGoogleUser({
      googleId: profile.sub,
      email: profile.email,
      name: profile.name,
      avatar: profile.picture,
    });

    const firstWorkspaceId = result.workspaces[0]?.businessId;
    await setSessionCookies(result.session.jwt, result.session.expiresAt, firstWorkspaceId);

    const isAdmin = isPlatformAdminEmail(result.user.email, result.user.systemRole);
    const target = isAdmin
      ? "/admin"
      : result.user.systemRole === "LEARNER"
        ? "/learn"
        : result.workspaces.length > 0
          ? `/u/${result.user._id.toString()}/dashboard`
          : "/onboarding";
    return NextResponse.redirect(new URL(target, appUrl));
  } catch {
    return NextResponse.redirect(new URL("/sign-in?error=oauth_failed", appUrl));
  }
}
