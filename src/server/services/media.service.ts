import { Types } from "mongoose";
import { connectDB } from "@/server/db/mongoose";
import {
  deleteImageKitRemoteFile,
  generateImageKitUploadAuth,
  isImageKitConfigured,
} from "@/server/integrations/imagekit";
import { MediaAsset, type AssetCategory } from "@/server/models";
import { AppError } from "@/server/security/http";
import { assertPlanLimit } from "./entitlement.service";
import { recordAuditLog } from "./audit.service";

export async function getUploadAuthForBusiness(params: {
  businessId: string;
  category: AssetCategory;
  mimeType: string;
  fileSize: number;
}) {
  await connectDB();
  await assertPlanLimit(params.businessId, "media");

  if (!isImageKitConfigured()) {
    throw new AppError(
      "IMAGEKIT_NOT_CONFIGURED",
      "ImageKit credentials (IMAGEKIT_PUBLIC_KEY, IMAGEKIT_PRIVATE_KEY, NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT) are not configured.",
      503
    );
  }

  try {
    return generateImageKitUploadAuth(params);
  } catch (err) {
    throw new AppError(
      "INVALID_UPLOAD",
      err instanceof Error ? err.message : "Invalid upload parameters.",
      400
    );
  }
}

export async function registerMediaAsset(params: {
  businessId: string;
  userId: string;
  imageKitFileId: string;
  fileName: string;
  originalName: string;
  mimeType: string;
  size: number;
  width?: number;
  height?: number;
  url: string;
  thumbnailUrl: string;
  folder: string;
  category: AssetCategory;
}) {
  await connectDB();
  await assertPlanLimit(params.businessId, "media");

  const expectedPrefix = `/startify/businesses/${params.businessId}/`;
  if (!params.folder.startsWith(expectedPrefix)) {
    throw new AppError("FORBIDDEN", "Asset folder does not match active workspace.", 403);
  }

  const asset = await MediaAsset.create({
    businessId: new Types.ObjectId(params.businessId),
    uploadedBy: new Types.ObjectId(params.userId),
    imageKitFileId: params.imageKitFileId,
    fileName: params.fileName,
    originalName: params.originalName,
    fileType: "image",
    mimeType: params.mimeType,
    size: params.size,
    width: params.width,
    height: params.height,
    url: params.url,
    thumbnailUrl: params.thumbnailUrl,
    folder: params.folder,
    category: params.category,
  });

  return { ...asset.toObject(), id: asset._id.toString() };
}

export async function listMediaAssets(businessId: string, category?: AssetCategory) {
  await connectDB();
  const filter: Record<string, unknown> = { businessId: new Types.ObjectId(businessId) };
  if (category) filter.category = category;

  const assets = await MediaAsset.find(filter).sort({ createdAt: -1 }).limit(100).lean();
  return {
    configured: isImageKitConfigured(),
    items: assets.map((a) => ({ ...a, id: a._id.toString() })),
  };
}

export async function deleteMediaAsset(businessId: string, assetId: string, actorId: string) {
  await connectDB();
  if (!Types.ObjectId.isValid(assetId)) {
    throw new AppError("INVALID_ID", "Invalid media asset ID.", 400);
  }

  const asset = await MediaAsset.findOne({
    _id: new Types.ObjectId(assetId),
    businessId: new Types.ObjectId(businessId),
  }).lean();

  if (!asset) {
    throw new AppError("NOT_FOUND", "Media asset not found in this workspace.", 404);
  }

  await deleteImageKitRemoteFile(asset.imageKitFileId);
  await MediaAsset.deleteOne({ _id: asset._id, businessId: new Types.ObjectId(businessId) });

  await recordAuditLog({
    businessId,
    actorId,
    action: "MEDIA_ASSET_DELETED",
    resourceType: "MediaAsset",
    resourceId: assetId,
  });

  return { deleted: true };
}
