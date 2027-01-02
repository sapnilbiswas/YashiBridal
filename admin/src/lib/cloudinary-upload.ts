export interface UploadedCloudinaryAsset {
  cloudinaryPublicId: string;
  secureUrl: string;
  width: number;
  height: number;
  format: string;
  fileSizeBytes: number;
}

export interface UploadProgressState {
  completed: number;
  total: number;
  stage: "signing" | "optimizing" | "uploading" | "saving";
}

interface SignedUploadPayload {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  signature: string;
  allowedFormats?: string[];
  maxFileSizeBytes?: number;
}

const SIGNATURE_CACHE_TTL_MS = 5 * 60 * 1000; // Signatures are valid 1h; reuse locally for 5 min
const signatureCache = new Map<
  string,
  { data: SignedUploadPayload; expiresAt: number }
>();

export function clearUploadSignatureCache(): void {
  signatureCache.clear();
}

const MAX_RASTER_DIMENSION = 1800;
const MIN_OPTIMIZE_BYTES = 180 * 1024;
const UPLOAD_CONCURRENCY = 3;
const OPTIMIZABLE_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

async function getSignedParams(folder: string): Promise<SignedUploadPayload> {
  const cached = signatureCache.get(folder);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const sigRes = await fetch("/api/upload-signature", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ folder }),
  });

  if (!sigRes.ok) {
    const errJson = (await sigRes.json().catch(() => ({}))) as {
      error?: { message?: string };
    };
    throw new Error(
      errJson.error?.message ||
        "Cloudinary upload is not configured. Paste a media URL instead."
    );
  }

  const sig = (await sigRes.json()) as SignedUploadPayload;
  signatureCache.set(folder, {
    data: sig,
    expiresAt: Date.now() + SIGNATURE_CACHE_TTL_MS,
  });
  return sig;
}

async function encodeOffscreen(
  canvas: OffscreenCanvas,
  mimeType: string,
  quality?: number
): Promise<Blob | null> {
  const blob = await canvas.convertToBlob({ type: mimeType, quality }).catch(() => null);
  return blob && blob.type === mimeType ? blob : null;
}

async function encodeHtmlCanvas(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number
): Promise<Blob | null> {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((res) => resolve(res), mimeType, quality)
  );
  return blob && blob.type === mimeType ? blob : null;
}

/**
 * Downscales oversized camera/DSLR photos (> 1800px or heavy rasters) in-browser
 * to crisp high-quality WebP (or JPEG for opaque inputs if WebP encoding is unsupported,
 * preserving PNG transparency safely) before sending over the network.
 */
export async function optimizeImageForUpload(file: File): Promise<File> {
  if (
    !OPTIMIZABLE_IMAGE_TYPES.has(file.type) ||
    file.size < MIN_OPTIMIZE_BYTES ||
    typeof createImageBitmap !== "function"
  ) {
    return file;
  }

  let bitmap: ImageBitmap | null = null;
  try {
    bitmap = await createImageBitmap(file);
    const { width, height } = bitmap;
    const maxDim = Math.max(width, height);
    if (maxDim <= 0) return file;

    const scale = maxDim > MAX_RASTER_DIMENSION ? MAX_RASTER_DIMENSION / maxDim : 1;
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));
    const isOpaqueSource = file.type === "image/jpeg";

    let blob: Blob | null = null;
    if (typeof OffscreenCanvas !== "undefined") {
      const canvas = new OffscreenCanvas(targetW, targetH);
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;
      ctx.drawImage(bitmap, 0, 0, targetW, targetH);
      blob = await encodeOffscreen(canvas, "image/webp", 0.88);
      if (!blob && isOpaqueSource) {
        blob = await encodeOffscreen(canvas, "image/jpeg", 0.88);
      } else if (!blob && scale < 1) {
        blob = await encodeOffscreen(canvas, "image/png");
      }
    } else if (typeof document !== "undefined") {
      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;
      ctx.drawImage(bitmap, 0, 0, targetW, targetH);
      blob = await encodeHtmlCanvas(canvas, "image/webp", 0.88);
      if (!blob && isOpaqueSource) {
        blob = await encodeHtmlCanvas(canvas, "image/jpeg", 0.88);
      } else if (!blob && scale < 1) {
        blob = await encodeHtmlCanvas(canvas, "image/png");
      }
    }

    if (!blob || blob.size >= file.size * 0.92) {
      return file;
    }

    const ext =
      blob.type === "image/webp" ? "webp" : blob.type === "image/png" ? "png" : "jpg";
    const stem = file.name.replace(/\.[^.]+$/, "") || "media";
    return new File([blob], `${stem}.${ext}`, {
      type: blob.type,
      lastModified: file.lastModified,
    });
  } catch {
    return file;
  } finally {
    bitmap?.close?.();
  }
}

async function uploadSingleFile(
  rawFile: File,
  sig: SignedUploadPayload,
  allowedFormatsCsv: string,
  maxBytes: number,
  options: { altTextFallback?: string; registerInLibrary?: boolean }
): Promise<UploadedCloudinaryAsset> {
  if (rawFile.size > maxBytes) {
    throw new Error(
      `File "${rawFile.name}" exceeds maximum upload limit of ${Math.round(maxBytes / (1024 * 1024))} MB.`
    );
  }

  const file = await optimizeImageForUpload(rawFile);

  const fd = new FormData();
  fd.append("file", file);
  fd.append("api_key", sig.apiKey);
  fd.append("timestamp", String(sig.timestamp));
  fd.append("signature", sig.signature);
  fd.append("folder", sig.folder);
  // Every parameter included in server-side api_sign_request MUST be sent in FormData
  if (allowedFormatsCsv) {
    fd.append("allowed_formats", allowedFormatsCsv);
  }

  const uploadRes = await fetch(
    `https://api.cloudinary.com/v1_1/${sig.cloudName}/auto/upload`,
    { method: "POST", body: fd }
  );
  if (!uploadRes.ok) {
    const errBody = (await uploadRes.json().catch(() => null)) as {
      error?: { message?: string };
    } | null;
    throw new Error(
      errBody?.error?.message
        ? `Cloudinary upload failed for ${rawFile.name}: ${errBody.error.message}`
        : `Cloudinary upload failed for ${rawFile.name} (HTTP ${uploadRes.status})`
    );
  }

  const data = (await uploadRes.json()) as {
    public_id: string;
    secure_url: string;
    width?: number;
    height?: number;
    format?: string;
    bytes?: number;
  };

  const asset: UploadedCloudinaryAsset = {
    cloudinaryPublicId: data.public_id,
    secureUrl: data.secure_url,
    width: Math.max(1, Math.round(data.width || 1200)),
    height: Math.max(1, Math.round(data.height || 1500)),
    format: (data.format || "jpg").slice(0, 24),
    fileSizeBytes: Math.max(0, Math.round(data.bytes ?? file.size)),
  };

  if (options.registerInLibrary !== false) {
    const regRes = await fetch("/api/media", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...asset,
        altText: (options.altTextFallback || rawFile.name).slice(0, 240),
      }),
    }).catch(() => null);
    if (regRes && !regRes.ok) {
      const regErr = (await regRes.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      throw new Error(
        regErr?.error?.message ||
          `Uploaded to Cloudinary, but failed to save ${rawFile.name} to Media Library.`
      );
    }
  }

  return asset;
}

/**
 * Optimizes raster photos client-side and uploads files concurrently (up to 3 in parallel)
 * to Cloudinary using a cached server-signed token, recording them in the Media Library.
 */
export async function uploadFilesToCloudinary(
  files: FileList | File[],
  options: {
    folder?: string;
    altTextFallback?: string;
    registerInLibrary?: boolean;
    onProgress?: (progress: UploadProgressState) => void;
  } = {}
): Promise<UploadedCloudinaryAsset[]> {
  const list = Array.from(files);
  if (list.length === 0) return [];

  const folder = options.folder ?? "yashibridal/products";
  options.onProgress?.({ completed: 0, total: list.length, stage: "signing" });

  const sig = await getSignedParams(folder);
  const allowedFormatsCsv =
    Array.isArray(sig.allowedFormats) && sig.allowedFormats.length > 0
      ? sig.allowedFormats.join(",")
      : "";
  const maxBytes = sig.maxFileSizeBytes ?? 50 * 1024 * 1024;

  options.onProgress?.({ completed: 0, total: list.length, stage: "uploading" });

  const results = new Array<UploadedCloudinaryAsset>(list.length);
  let nextIdx = 0;
  let completed = 0;
  let aborted = false;
  let firstError: Error | null = null;

  const workerCount = Math.min(UPLOAD_CONCURRENCY, list.length);
  await Promise.allSettled(
    Array.from({ length: workerCount }, async () => {
      while (nextIdx < list.length && !aborted) {
        const currentIdx = nextIdx++;
        const rawFile = list[currentIdx]!;
        try {
          results[currentIdx] = await uploadSingleFile(
            rawFile,
            sig,
            allowedFormatsCsv,
            maxBytes,
            options
          );
          completed += 1;
          if (!aborted) {
            options.onProgress?.({
              completed,
              total: list.length,
              stage: completed === list.length ? "saving" : "uploading",
            });
          }
        } catch (err) {
          if (!aborted) {
            aborted = true;
            firstError = err instanceof Error ? err : new Error(String(err));
          }
          break;
        }
      }
    })
  );

  if (firstError) {
    signatureCache.delete(folder);
    throw firstError;
  }

  return results;
}
