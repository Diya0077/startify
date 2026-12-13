import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/server/auth/session";
import { generateSecureToken } from "@/server/security/crypto";
import { cookies } from "next/headers";

export async function GET() {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const existing = await getAuthenticatedSession();
  if (existing) {
    return NextResponse.redirect(new URL(`/u/${existing.userId}/dashboard`, appUrl));
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;

  if (!clientId) {
    return NextResponse.redirect(new URL("/sign-in?error=google_not_configured", appUrl));
  }

  const state = generateSecureToken(16);
  const cookieStore = await cookies();
  cookieStore.set("startify_oauth_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 600,
    path: "/",
  });

  const redirectUri = `${appUrl}/api/auth/google/callback`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });

  return NextResponse.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
}
