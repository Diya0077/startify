import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE_NAME = "startify_session";
export const WORKSPACE_COOKIE_NAME = "startify_workspace";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface SessionJwtPayload {
  userId: string;
  sessionId: string;
  tokenId: string;
}

function getEncodedSecret(): Uint8Array {
  const secret =
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    (process.env.NODE_ENV !== "production"
      ? "startify-dev-fallback-secret-change-in-production-32bytes"
      : "");

  if (!secret || secret.length < 16) {
    throw new Error("AUTH_SECRET environment variable must be set (minimum 16 characters).");
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionJwt(payload: SessionJwtPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getEncodedSecret());
}

export async function verifySessionJwt(token: string | undefined): Promise<SessionJwtPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getEncodedSecret(), {
      algorithms: ["HS256"],
    });
    if (
      typeof payload.userId === "string" &&
      typeof payload.sessionId === "string" &&
      typeof payload.tokenId === "string"
    ) {
      return {
        userId: payload.userId,
        sessionId: payload.sessionId,
        tokenId: payload.tokenId,
      };
    }
    return null;
  } catch {
    return null;
  }
}
