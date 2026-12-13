import { Schema, model, models, type Document, type Model, type Types } from "mongoose";

export interface IDnsRecord {
  type: "CNAME" | "A" | "TXT";
  name: string;
  value: string;
  verified: boolean;
}

export interface ICustomDomain extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  websiteId: Types.ObjectId;
  domain: string;
  isPrimary: boolean;
  status: "PENDING_VERIFICATION" | "VERIFIED" | "FAILED";
  verificationToken: string;
  dnsRecords: IDnsRecord[];
  lastCheckedAt?: Date;
  verifiedAt?: Date;
  errorMessage?: string;
  createdAt: Date;
  updatedAt: Date;
}

const CustomDomainSchema = new Schema<ICustomDomain>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    websiteId: { type: Schema.Types.ObjectId, ref: "Website", required: true, index: true },
    domain: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 253,
    },
    isPrimary: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ["PENDING_VERIFICATION", "VERIFIED", "FAILED"],
      default: "PENDING_VERIFICATION",
      index: true,
    },
    verificationToken: { type: String, required: true },
    dnsRecords: {
      type: [
        {
          type: { type: String, enum: ["CNAME", "A", "TXT"], required: true },
          name: { type: String, required: true },
          value: { type: String, required: true },
          verified: { type: Boolean, default: false },
        },
      ],
      default: [],
    },
    lastCheckedAt: { type: Date },
    verifiedAt: { type: Date },
    errorMessage: { type: String, maxlength: 500 },
  },
  { timestamps: true }
);

CustomDomainSchema.index({ businessId: 1, isPrimary: -1 });

export const CustomDomain: Model<ICustomDomain> =
  (models.CustomDomain as Model<ICustomDomain>) ||
  model<ICustomDomain>("CustomDomain", CustomDomainSchema);
