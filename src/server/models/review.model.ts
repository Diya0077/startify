import { Schema, model, models, type Document, type Model, type Types } from "mongoose";

export interface IWebsiteReview extends Document {
  _id: Types.ObjectId;
  businessId: Types.ObjectId;
  websiteId: Types.ObjectId;
  websiteSlug: string;
  authorName: string;
  authorRole?: string;
  authorEmail?: string;
  rating: number;
  quote: string;
  status: "PENDING" | "APPROVED" | "HIDDEN";
  businessReply?: string;
  repliedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const WebsiteReviewSchema = new Schema<IWebsiteReview>(
  {
    businessId: { type: Schema.Types.ObjectId, ref: "Business", required: true, index: true },
    websiteId: { type: Schema.Types.ObjectId, ref: "Website", required: true, index: true },
    websiteSlug: { type: String, required: true, trim: true, lowercase: true, index: true },
    authorName: { type: String, required: true, trim: true, maxlength: 100 },
    authorRole: { type: String, trim: true, maxlength: 100 },
    authorEmail: { type: String, trim: true, lowercase: true, maxlength: 160 },
    rating: { type: Number, required: true, min: 1, max: 5 },
    quote: { type: String, required: true, trim: true, maxlength: 1000 },
    status: {
      type: String,
      enum: ["PENDING", "APPROVED", "HIDDEN"],
      default: "APPROVED",
      index: true,
    },
    businessReply: { type: String, trim: true, maxlength: 600 },
    repliedAt: { type: Date },
  },
  { timestamps: true }
);

WebsiteReviewSchema.index({ businessId: 1, createdAt: -1 });
WebsiteReviewSchema.index({ websiteSlug: 1, status: 1, createdAt: -1 });

export const WebsiteReview: Model<IWebsiteReview> =
  (models.WebsiteReview as Model<IWebsiteReview>) ||
  model<IWebsiteReview>("WebsiteReview", WebsiteReviewSchema);
