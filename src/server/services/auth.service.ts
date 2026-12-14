import crypto from "node:crypto";
import { Types } from "mongoose";
import { connectDB } from "@/server/db/mongoose";
import { OtpVerificationEmail } from "@/server/emails/OtpVerificationEmail";
import { renderEmailTemplate } from "@/server/integrations/mailer";
import { LearnerProfile, User } from "@/server/models";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { createUserSession, isPlatformAdminEmail, revokeAllUserSessions } from "@/server/auth/session";
import { generateSecureToken, sha256 } from "@/server/security/crypto";
import { AppError } from "@/server/security/http";
import { recordAuditLog } from "./audit.service";
import { sendTransactionalEmail } from "./notification.service";
import { getUserWorkspaces } from "@/server/auth/tenant";

function getAppUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
}

function generateSixDigitOtp(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export async function registerUser(params: {
  name: string;
  email: string;
  password: string;
  accountType?: "BUSINESS" | "LEARNER";
  ipAddress?: string;
  userAgent?: string;
}) {
  await connectDB();
  const normalizedEmail = params.email.trim().toLowerCase();

  const existing = await User.findOne({ email: normalizedEmail }).select("_id").lean();
  if (existing) {
    throw new AppError("EMAIL_EXISTS", "An account with this email already exists.", 409);
  }

  const passwordHash = await hashPassword(params.password);
  const rawVerifyToken = generateSecureToken(24);
  const verifyTokenHash = sha256(rawVerifyToken);
  const otp = generateSixDigitOtp();
  const otpHash = sha256(otp);

  const isAdmin = isPlatformAdminEmail(normalizedEmail);

  const user = await User.create({
    name: params.name.trim(),
    email: normalizedEmail,
    passwordHash,
    emailVerified: false,
    emailVerificationTokenHash: verifyTokenHash,
    emailVerificationOtpHash: otpHash,
    emailVerificationExpires: new Date(Date.now() + 10 * 60 * 1000),
    authenticationProviders: ["credentials"],
    systemRole: isAdmin ? "SUPER_ADMIN" : params.accountType === "LEARNER" ? "LEARNER" : "USER",
    status: "ACTIVE",
  });

  if (params.accountType === "LEARNER") {
    await LearnerProfile.create({ userId: user._id });
  }

  const session = await createUserSession({
    userId: user._id.toString(),
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  const html = await renderEmailTemplate(
    OtpVerificationEmail({
      name: user.name,
      otp,
      expiresMinutes: 10,
      supportEmail: process.env.ADMIN_CONTACT_EMAIL || process.env.GMAIL_USER || "support@startify.in",
    })
  );

  await sendTransactionalEmail({
    userId: user._id.toString(),
    type: "EMAIL_VERIFICATION_OTP",
    to: normalizedEmail,
    subject: `${otp} is your Startify verification code`,
    html,
    idempotencyKey: `verify-otp-${user._id.toString()}-${otpHash.slice(0, 12)}`,
  });

  await recordAuditLog({
    actorId: user._id.toString(),
    action: "AUTH_REGISTER",
    resourceType: "User",
    resourceId: user._id.toString(),
    ipAddress: params.ipAddress,
  });

  return {
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      systemRole: user.systemRole,
      isPlatformAdmin: isAdmin,
    },
    session,
    verificationTokenDev: process.env.NODE_ENV !== "production" ? rawVerifyToken : undefined,
    otpDev: process.env.NODE_ENV !== "production" ? otp : undefined,
  };
}

export async function loginUser(params: {
  email: string;
  password: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  await connectDB();
  const normalizedEmail = params.email.trim().toLowerCase();

  const user = await User.findOne({ email: normalizedEmail })
    .select("+passwordHash name email avatar emailVerified status")
    .lean();

  if (!user || !user.passwordHash) {
    throw new AppError("INVALID_CREDENTIALS", "Invalid email or password.", 401);
  }

  if (user.status !== "ACTIVE") {
    throw new AppError("ACCOUNT_SUSPENDED", "This account is currently suspended.", 403);
  }

  const valid = await verifyPassword(params.password, user.passwordHash);
  if (!valid) {
    await recordAuditLog({
      actorId: user._id.toString(),
      action: "AUTH_LOGIN_FAILED",
      resourceType: "User",
      resourceId: user._id.toString(),
      status: "FAILURE",
      ipAddress: params.ipAddress,
    });
    throw new AppError("INVALID_CREDENTIALS", "Invalid email or password.", 401);
  }

  await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } });
  const workspaces = await getUserWorkspaces(user._id.toString());
  const defaultWorkspaceId = workspaces[0]?.businessId;

  const session = await createUserSession({
    userId: user._id.toString(),
    activeBusinessId: defaultWorkspaceId,
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  });

  await recordAuditLog({
    businessId: defaultWorkspaceId,
    actorId: user._id.toString(),
    action: "AUTH_LOGIN",
    resourceType: "User",
    resourceId: user._id.toString(),
    ipAddress: params.ipAddress,
  });

  return {
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      avatar: user.avatar,
      emailVerified: Boolean(user.emailVerified),
      systemRole: user.systemRole ?? "USER",
      isPlatformAdmin: isPlatformAdminEmail(user.email, user.systemRole),
    },
    workspaces,
    activeBusinessId: defaultWorkspaceId,
    session,
  };
}

export async function verifyEmailByToken(token: string) {
  await connectDB();
  const tokenHash = sha256(token);
  const user = await User.findOne({
    emailVerificationTokenHash: tokenHash,
    emailVerificationExpires: { $gt: new Date() },
  });

  if (!user) {
    throw new AppError("INVALID_TOKEN", "Verification link is invalid or has expired.", 400);
  }

  user.emailVerified = true;
  user.emailVerifiedAt = new Date();
  user.emailVerificationTokenHash = undefined;
  user.emailVerificationOtpHash = undefined;
  user.emailVerificationExpires = undefined;
  await user.save();

  return {
    verified: true,
    email: user.email,
    userId: user._id.toString(),
    systemRole: user.systemRole ?? "USER",
    isPlatformAdmin: isPlatformAdminEmail(user.email, user.systemRole),
  };
}

export async function verifyEmailByOtp(email: string, otp: string) {
  await connectDB();
  const normalizedEmail = email.trim().toLowerCase();
  const otpHash = sha256(otp.trim());

  const user = await User.findOne({
    email: normalizedEmail,
    emailVerificationOtpHash: otpHash,
    emailVerificationExpires: { $gt: new Date() },
  });

  if (!user) {
    throw new AppError("INVALID_OTP", "Verification code is invalid or has expired.", 400);
  }

  user.emailVerified = true;
  user.emailVerifiedAt = new Date();
  user.emailVerificationTokenHash = undefined;
  user.emailVerificationOtpHash = undefined;
  user.emailVerificationExpires = undefined;
  await user.save();

  return {
    verified: true,
    email: user.email,
    userId: user._id.toString(),
    systemRole: user.systemRole ?? "USER",
    isPlatformAdmin: isPlatformAdminEmail(user.email, user.systemRole),
  };
}

export async function resendVerificationOtp(email: string) {
  await connectDB();
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select("name email emailVerified");
  if (!user) {
    throw new AppError("NOT_FOUND", "No account found with this email.", 404);
  }
  if (user.emailVerified) {
    return { alreadyVerified: true };
  }

  const otp = generateSixDigitOtp();
  const otpHash = sha256(otp);
  user.emailVerificationOtpHash = otpHash;
  user.emailVerificationExpires = new Date(Date.now() + 10 * 60 * 1000);
  await user.save();

  const html = await renderEmailTemplate(
    OtpVerificationEmail({
      name: user.name,
      otp,
      expiresMinutes: 10,
      supportEmail: process.env.ADMIN_CONTACT_EMAIL || process.env.GMAIL_USER || "support@startify.in",
    })
  );

  await sendTransactionalEmail({
    userId: user._id.toString(),
    type: "EMAIL_VERIFICATION_OTP",
    to: user.email,
    subject: `${otp} is your Startify verification code`,
    html,
    idempotencyKey: `verify-otp-resend-${user._id.toString()}-${otpHash.slice(0, 12)}`,
  });

  return {
    sent: true,
    otpDev: process.env.NODE_ENV !== "production" ? otp : undefined,
  };
}

export async function requestPasswordReset(email: string) {
  await connectDB();
  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select("name email");
  if (!user) {
    return { sent: true };
  }

  const rawToken = generateSecureToken(24);
  const tokenHash = sha256(rawToken);

  user.passwordResetTokenHash = tokenHash;
  user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000);
  await user.save();

  const resetUrl = `${getAppUrl()}/reset-password?token=${rawToken}`;
  await sendTransactionalEmail({
    userId: user._id.toString(),
    type: "PASSWORD_RESET",
    to: user.email,
    subject: "Reset your Startify password",
    html: `<div style="background:#f1f5f9;padding:32px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;"><div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;"><div style="background:linear-gradient(135deg,#1d4ed8 0%,#2563eb 52%,#06b6d4 100%);padding:24px 32px;text-align:center;"><div style="display:inline-block;padding:6px;border-radius:14px;background:#ffffff;margin-bottom:10px;"><img src="cid:startify-logo" alt="Startify" width="40" height="40" style="display:block;border-radius:8px;" /></div><h1 style="color:#ffffff;font-size:21px;font-weight:800;margin:0;">Startify Password Reset</h1></div><div style="padding:32px;color:#334155;font-size:14px;line-height:22px;"><p style="margin:0 0 14px;">Hi ${user.name},</p><p style="margin:0 0 20px;">Click the button below to reset your Startify password. This link expires in 1 hour.</p><p style="text-align:center;margin:24px 0;"><a href="${resetUrl}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 24px;border-radius:10px;">Reset Password</a></p></div></div></div>`,
    idempotencyKey: `reset-${user._id.toString()}-${tokenHash.slice(0, 12)}`,
  });

  return {
    sent: true,
    resetTokenDev: process.env.NODE_ENV !== "production" ? rawToken : undefined,
  };
}

export async function resetPasswordWithToken(token: string, newPassword: string) {
  await connectDB();
  const tokenHash = sha256(token);
  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpires: { $gt: new Date() },
  });

  if (!user) {
    throw new AppError("INVALID_TOKEN", "Password reset link is invalid or has expired.", 400);
  }

  user.passwordHash = await hashPassword(newPassword);
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpires = undefined;
  await user.save();

  await revokeAllUserSessions(user._id.toString());

  await recordAuditLog({
    actorId: user._id.toString(),
    action: "AUTH_PASSWORD_RESET",
    resourceType: "User",
    resourceId: user._id.toString(),
  });

  return { reset: true };
}

export async function changeUserPassword(
  userId: string,
  currentPassword: string,
  newPassword: string
) {
  await connectDB();
  const user = await User.findById(new Types.ObjectId(userId)).select("+passwordHash");
  if (!user || !user.passwordHash) {
    throw new AppError("NOT_FOUND", "User account not found.", 404);
  }

  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) {
    throw new AppError("INVALID_CREDENTIALS", "Current password is incorrect.", 400);
  }

  user.passwordHash = await hashPassword(newPassword);
  await user.save();
  return { changed: true };
}

export async function updateUserProfile(
  userId: string,
  updates: { name?: string; avatar?: string }
) {
  await connectDB();
  const clean: Record<string, unknown> = {};
  if (typeof updates.name === "string" && updates.name.trim().length >= 2) {
    clean.name = updates.name.trim();
  }
  if (typeof updates.avatar === "string") {
    clean.avatar = updates.avatar.trim() || undefined;
  }

  const user = await User.findByIdAndUpdate(
    new Types.ObjectId(userId),
    { $set: clean },
    { returnDocument: "after" }
  )
    .select("name email avatar emailVerified")
    .lean();

  if (!user) {
    throw new AppError("NOT_FOUND", "User not found.", 404);
  }

  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    avatar: user.avatar,
    emailVerified: Boolean(user.emailVerified),
  };
}

export async function findOrCreateGoogleUser(profile: {
  googleId: string;
  email: string;
  name: string;
  avatar?: string;
}) {
  await connectDB();
  const normalizedEmail = profile.email.trim().toLowerCase();
  const isAdmin = isPlatformAdminEmail(normalizedEmail);
  let user = await User.findOne({ email: normalizedEmail });

  if (!user) {
    user = await User.create({
      name: profile.name.trim() || normalizedEmail.split("@")[0],
      email: normalizedEmail,
      avatar: profile.avatar,
      googleId: profile.googleId,
      emailVerified: true,
      emailVerifiedAt: new Date(),
      authenticationProviders: ["google"],
      systemRole: isAdmin ? "SUPER_ADMIN" : "USER",
      status: "ACTIVE",
    });
  } else {
    if (!user.authenticationProviders.includes("google")) {
      user.authenticationProviders.push("google");
    }
    if (isAdmin && user.systemRole !== "SUPER_ADMIN") {
      user.systemRole = "SUPER_ADMIN";
    }
    user.googleId = user.googleId || profile.googleId;
    user.emailVerified = true;
    user.avatar = user.avatar || profile.avatar;
    user.lastLoginAt = new Date();
    await user.save();
  }

  const workspaces = await getUserWorkspaces(user._id.toString());
  const session = await createUserSession({
    userId: user._id.toString(),
    activeBusinessId: workspaces[0]?.businessId,
  });

  return { user, workspaces, session };
}
