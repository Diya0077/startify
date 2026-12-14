import { Schema, model, models, type Document, type Model } from "mongoose";

export interface IPlatformCategory extends Document {
  slug: string;
  name: string;
  description: string;
  accentColor: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const PlatformCategorySchema = new Schema<IPlatformCategory>(
  {
    slug: { type: String, required: true, unique: true, trim: true, uppercase: true, maxlength: 48 },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 260, default: "" },
    accentColor: { type: String, trim: true, maxlength: 20, default: "#2563EB" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const PlatformCategory: Model<IPlatformCategory> =
  models.PlatformCategory || model<IPlatformCategory>("PlatformCategory", PlatformCategorySchema);
