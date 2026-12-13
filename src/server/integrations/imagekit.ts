import crypto from "node:crypto";
import { hmacSha1Hex } from "@/server/security/crypto";

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
] as const;

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export function isImageKitConfigured(): boolean {
  return Boolean(
    process.env.IMAGEKIT_PUBLIC_KEY &&
      process.env.IMAGEKIT_PRIVATE_KEY &&
      process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT
  );
}

export function generateImageKitUploadAuth(params: {
  businessId: string;
  category: string;
  mimeType: string;
  fileSize: number;
}) {
  if (!(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(params.mimeType)) {
    throw new Error("Unsupported image MIME type. Allowed: JPEG, PNG, WebP, AVIF.");
  }
  if (params.fileSize <= 0 || params.fileSize > MAX_IMAGE_SIZE_BYTES) {
    throw new Error("File size exceeds 5 MB maximum limit.");
  }
  if (!isImageKitConfigured()) {
    throw new Error("ImageKit credentials are not configured.");
  }

  const token = crypto.randomUUID();
  const expire = Math.floor(Date.now() / 1000) + 1800; // 30 minutes
  const signature = hmacSha1Hex(process.env.IMAGEKIT_PRIVATE_KEY!, `${token}${expire}`);
  const folder = `/startify/businesses/${params.businessId}/${params.category}`;

  return {
    token,
    expire,
    signature,
    publicKey: process.env.IMAGEKIT_PUBLIC_KEY!,
    urlEndpoint: process.env.NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT!,
    folder,
  };
}

export async function deleteImageKitRemoteFile(fileId: string): Promise<boolean> {
  if (!process.env.IMAGEKIT_PRIVATE_KEY) return false;
  try {
    const auth = Buffer.from(`${process.env.IMAGEKIT_PRIVATE_KEY}:`).toString("base64");
    const res = await fetch(`https://api.imagekit.io/v1/files/${encodeURIComponent(fileId)}`, {
      method: "DELETE",
      headers: { Authorization: `Basic ${auth}` },
    });
    return res.ok || res.status === 404;
  } catch {
    return false;
  }
}
