import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, WORKSPACE_COOKIE_NAME } from "@/server/auth/jwt";

export async function GET(request: NextRequest) {
  const nextPath = request.nextUrl.searchParams.get("next") || "/sign-in";
  const safeNext = nextPath.startsWith("/") ? nextPath : "/sign-in";
  const response = NextResponse.redirect(new URL(safeNext, request.url));
  response.cookies.delete(SESSION_COOKIE_NAME);
  response.cookies.delete(WORKSPACE_COOKIE_NAME);
  return response;
}
