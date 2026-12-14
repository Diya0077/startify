import "server-only";
import { cookies, headers } from "next/headers";
import { connectDB } from "@/server/db/mongoose";
import { Session, User } from "@/server/models";
import { generateSecureToken, sha256 } from "@/server/security/crypto";
import {
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
  WORKSPACE_COOKIE_NAME,
  signSessionJwt,
  verifySessionJwt,
} from "./jwt";

export interface AuthenticatedSession {
  userId: string;
  sessionId: string;
  user: {
    id: string;
    name: string;
    email: string;
    avatar?: string;
    emailVerified: boolean;
    systemRole: "USER" | "SUPER_ADMIN" | "LEARNER";
    isPlatformAdmin: boolean;
    status: "ACTIVE" | "SUSPENDED";
  };
  activeBusinessIdFromSession?: string;
}

export function isPlatformAdminEmail(email: string, systemRole?: string): boolean {
  if (systemRole === "SUPER_ADMIN") return true;
  const normalized = email.trim().toLowerCase();
  const configured = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (configured.includes(normalized)) return true;
  if (process.env.GMAIL_USER && normalized === process.env.GMAIL_USER.trim().toLowerCase()) {
    return true;
  }
  return false;
}

export async function createUserSession(params: {
  userId: string;
  activeBusinessId?: string;
  userAgent?: string;
  ipAddress?: string;
}): Promise<{ jwt: string; expiresAt: Date; sessionId: string }> {
  await connectDB();
  const rawToken = generateSecureToken(24);
  const tokenHash = sha256(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  const session = await Session.create({
    userId: params.userId,
    tokenHash,
    activeBusinessId: params.activeBusinessId || undefined,
    userAgent: params.userAgent?.slice(0, 300),
    ipAddress: params.ipAddress?.slice(0, 64),
    expiresAt,
  });

  const jwt = await signSessionJwt({
    userId: params.userId,
    sessionId: session._id.toString(),
    tokenId: rawToken,
  });

  return { jwt, expiresAt, sessionId: session._id.toString() };
}

export async function setSessionCookies(
  jwt: string,
  expiresAt: Date,
  activeBusinessId?: string
): Promise<void> {
  const cookieStore = await cookies();
  const isProd = process.env.NODE_ENV === "production";

  cookieStore.set(SESSION_COOKIE_NAME, jwt, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    expires: expiresAt,
    path: "/",
  });

  if (activeBusinessId) {
    cookieStore.set(WORKSPACE_COOKIE_NAME, activeBusinessId, {
      httpOnly: true,
      secure: isProd,
      sameSite: "lax",
      expires: expiresAt,
      path: "/",
    });
  }
}

export async function setActiveWorkspaceCookie(businessId: string): Promise<void> {
  const cookieStore = await cookies();
  const isProd = process.env.NODE_ENV === "production";
  cookieStore.set(WORKSPACE_COOKIE_NAME, businessId, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    expires: new Date(Date.now() + SESSION_TTL_MS),
    path: "/",
  });
}

export async function clearSessionCookies(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
  cookieStore.delete(WORKSPACE_COOKIE_NAME);
}

export async function revokeCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const jwt = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const payload = await verifySessionJwt(jwt);
  if (payload) {
    await connectDB();
    await Session.updateOne(
      { _id: payload.sessionId, tokenHash: sha256(payload.tokenId) },
      { $set: { revokedAt: new Date() } }
    );
  }
  await clearSessionCookies();
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
  await connectDB();
  await Session.updateMany(
    { userId, revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } }
  );
}

export async function getAuthenticatedSession(): Promise<AuthenticatedSession | null> {
  const cookieStore = await cookies();
  const jwt = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const payload = await verifySessionJwt(jwt);
  if (!payload) return null;

  await connectDB();
  const session = await Session.findOne({
    _id: payload.sessionId,
    userId: payload.userId,
    tokenHash: sha256(payload.tokenId),
    revokedAt: { $exists: false },
    expiresAt: { $gt: new Date() },
  })
    .select("userId activeBusinessId")
    .lean();

  if (!session) return null;

  const user = await User.findById(payload.userId)
    .select("name email avatar emailVerified systemRole status")
    .lean();

  if (!user || user.status !== "ACTIVE") {
    return null;
  }

  return {
    userId: user._id.toString(),
    sessionId: payload.sessionId,
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      avatar: user.avatar,
      emailVerified: Boolean(user.emailVerified),
      systemRole: user.systemRole ?? "USER",
      isPlatformAdmin: isPlatformAdminEmail(user.email, user.systemRole),
      status: user.status,
    },
    activeBusinessIdFromSession: session.activeBusinessId?.toString(),
  };
}

export async function getRequestClientMeta(): Promise<{ ipAddress: string; userAgent: string }> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for");
  const ipAddress = forwarded?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  const userAgent = h.get("user-agent") ?? "unknown";
  return { ipAddress, userAgent };
}
