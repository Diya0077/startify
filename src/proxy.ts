import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionJwt } from "@/server/auth/jwt";
import { resolveWebsiteSlugByHost } from "@/server/services/domain.service";

const PROTECTED_PREFIXES = ["/u/", "/dashboard", "/onboarding", "/accept-invite", "/admin"];
const AUTH_ONLY_PUBLIC_PATHS = [
  "/",
  "/sign-in",
  "/sign-up",
  "/forgot-password",
  "/reset-password",
];

function isPlatformHost(hostHeader: string): boolean {
  const host = hostHeader.trim().toLowerCase().split(":")[0] ?? "";
  if (!host || host === "localhost" || host === "127.0.0.1") return true;
  if (host === "startify.in" || host === "www.startify.in") return true;
  if (host.endsWith(".vercel.app")) return true;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (appUrl) {
    try {
      const appHost = new URL(appUrl).hostname.toLowerCase();
      if (host === appHost) return true;
    } catch {
      // ignore invalid NEXT_PUBLIC_APP_URL
    }
  }
  return false;
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const hostHeader = request.headers.get("host") ?? "";

  if (
    hostHeader &&
    !isPlatformHost(hostHeader) &&
    !pathname.startsWith("/api/") &&
    !pathname.startsWith("/site/") &&
    !pathname.startsWith("/_next/")
  ) {
    try {
      const slug = await resolveWebsiteSlugByHost(hostHeader);
      if (slug) {
        const targetPath = pathname === "/" ? `/site/${slug}` : `/site/${slug}${pathname}`;
        const rewriteUrl = new URL(targetPath + search, request.url);
        return NextResponse.rewrite(rewriteUrl);
      }
    } catch {
      // fall through to default routing if DB is unreachable
    }
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const payload = await verifySessionJwt(token);

  const isProtected =
    PROTECTED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix)) ||
    (pathname === "/learn" ||
      (pathname.startsWith("/learn/") &&
        !pathname.startsWith("/learn/sign-in") &&
        !pathname.startsWith("/learn/sign-up")));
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
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
