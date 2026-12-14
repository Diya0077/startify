import { Schema, model, models, type Document, type Model, type Types } from "mongoose";

export interface IUser extends Document {
  _id: Types.ObjectId;
  name: string;
  email: string;
  passwordHash?: string;
  avatar?: string;
  emailVerified: boolean;
  emailVerifiedAt?: Date;
  emailVerificationTokenHash?: string;
  emailVerificationOtpHash?: string;
  emailVerificationExpires?: Date;
  passwordResetTokenHash?: string;
  passwordResetExpires?: Date;
  authenticationProviders: Array<"credentials" | "google">;
  googleId?: string;
  systemRole: "USER" | "SUPER_ADMIN" | "LEARNER";
  status: "ACTIVE" | "SUSPENDED";
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    passwordHash: { type: String, select: false },
    avatar: { type: String, trim: true },
    emailVerified: { type: Boolean, default: false },
    emailVerifiedAt: { type: Date },
    emailVerificationTokenHash: { type: String, select: false },
    emailVerificationOtpHash: { type: String, select: false },
    emailVerificationExpires: { type: Date, select: false },
    passwordResetTokenHash: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },
    authenticationProviders: {
      type: [String],
      enum: ["credentials", "google"],
      default: ["credentials"],
    },
    googleId: { type: String, sparse: true },
    systemRole: { type: String, enum: ["USER", "SUPER_ADMIN", "LEARNER"], default: "USER" },
    status: { type: String, enum: ["ACTIVE", "SUSPENDED"], default: "ACTIVE" },
    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

UserSchema.index({ emailVerificationTokenHash: 1 }, { sparse: true });
UserSchema.index({ passwordResetTokenHash: 1 }, { sparse: true });

export const User: Model<IUser> = models.User || model<IUser>("User", UserSchema);

export interface ISession extends Document {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  tokenHash: string;
  activeBusinessId?: Types.ObjectId;
  userAgent?: string;
  ipAddress?: string;
  expiresAt: Date;
  revokedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const SessionSchema = new Schema<ISession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    activeBusinessId: { type: Schema.Types.ObjectId, ref: "Business" },
    userAgent: { type: String, maxlength: 300 },
    ipAddress: { type: String, maxlength: 64 },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date },
  },
  { timestamps: true }
);

SessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
SessionSchema.index({ userId: 1, revokedAt: 1 });

export const Session: Model<ISession> = models.Session || model<ISession>("Session", SessionSchema);
