import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionJwt } from "@/server/auth/jwt";

const PROTECTED_PREFIXES = ["/u/", "/dashboard", "/onboarding", "/accept-invite", "/admin"];
const AUTH_ONLY_PUBLIC_PATHS = [
  "/",
  "/sign-in",
  "/sign-up",
  "/forgot-password",
  "/reset-password",
];

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const payload = await verifySessionJwt(token);

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(prefix)
  );
  const isAuthOrLanding = AUTH_ONLY_PUBLIC_PATHS.includes(pathname);

  if (isProtected && !payload) {
    const signInUrl = new URL("/sign-in", request.url);
    signInUrl.searchParams.set("next", pathname + search);
    return NextResponse.redirect(signInUrl);
  }

  if (isAuthOrLanding && payload) {
    return NextResponse.redirect(new URL(`/u/${payload.userId}/dashboard`, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/sign-in",
    "/sign-up",
    "/forgot-password",
    "/reset-password",
    "/verify-email",
    "/u/:path*",
    "/dashboard/:path*",
    "/onboarding/:path*",
    "/accept-invite/:path*",
    "/admin/:path*",
  ],
};
