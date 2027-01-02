import { v2 as cloudinary } from "cloudinary";
import { createLogger } from "@repo/utils";

const logger = createLogger("integrations:cloudinary");

export interface CloudinaryConfigStatus {
  configured: boolean;
  cloudName: string | null;
}

export function getCloudinaryStatus(): CloudinaryConfigStatus {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim() || null;
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim() || null;
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim() || null;
  return {
    configured: Boolean(cloudName && apiKey && apiSecret),
    cloudName,
  };
}

export interface SignedUploadParams {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  signature: string;
  allowedFormats: string[];
  maxFileSizeBytes: number;
}

const ALLOWED_IMAGE_FORMATS = ["jpg", "jpeg", "png", "webp", "avif", "svg", "mp4", "webm", "mov"];
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB max media upload (images & short showcase videos)

export function generateSignedUploadParams(
  folder = "yashibridal/products"
): SignedUploadParams {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error(
      "Cloudinary credentials (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET) are not configured."
    );
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const paramsToSign = {
    timestamp,
    folder,
    allowed_formats: ALLOWED_IMAGE_FORMATS.join(","),
  };

  const signature = cloudinary.utils.api_sign_request(paramsToSign, apiSecret);

  return {
    cloudName,
    apiKey,
    timestamp,
    folder,
    signature,
    allowedFormats: ALLOWED_IMAGE_FORMATS,
    maxFileSizeBytes: MAX_UPLOAD_BYTES,
  };
}

export async function deleteCloudinaryAsset(publicId: string): Promise<boolean> {
  const status = getCloudinaryStatus();
  if (!status.configured) {
    logger.warn("Skipping remote Cloudinary deletion because credentials are absent", {
      publicId,
    });
    return false;
  }

  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });

  const res = await cloudinary.uploader.destroy(publicId, { invalidate: true });
  return res.result === "ok" || res.result === "not found";
}
