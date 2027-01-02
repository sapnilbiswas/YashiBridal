export interface UploadedCloudinaryAsset {
  cloudinaryPublicId: string;
  secureUrl: string;
  width: number;
  height: number;
  format: string;
  fileSizeBytes: number;
}

/**
 * Uploads one or more media files directly to Cloudinary using a server-signed token
 * and records them in the Media Library table for reuse across products/sections.
 */
export async function uploadFilesToCloudinary(
  files: FileList | File[],
  options: { folder?: string; altTextFallback?: string; registerInLibrary?: boolean } = {}
): Promise<UploadedCloudinaryAsset[]> {
  const list = Array.from(files);
  if (list.length === 0) return [];

  const folder = options.folder ?? "yashibridal/products";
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
      errJson.error?.message || "Cloudinary upload is not configured. Paste a media URL instead."
    );
  }

  const sig = (await sigRes.json()) as {
    cloudName: string;
    apiKey: string;
    timestamp: number;
    folder: string;
    signature: string;
    allowedFormats?: string[];
    maxFileSizeBytes?: number;
  };

  const allowedFormatsCsv =
    Array.isArray(sig.allowedFormats) && sig.allowedFormats.length > 0
      ? sig.allowedFormats.join(",")
      : "";
  const maxBytes = sig.maxFileSizeBytes ?? 50 * 1024 * 1024;

  const uploaded: UploadedCloudinaryAsset[] = [];

  for (const file of list) {
    if (file.size > maxBytes) {
      throw new Error(
        `File "${file.name}" exceeds maximum upload limit of ${Math.round(maxBytes / (1024 * 1024))} MB.`
      );
    }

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
          ? `Cloudinary upload failed for ${file.name}: ${errBody.error.message}`
          : `Cloudinary upload failed for ${file.name} (HTTP ${uploadRes.status})`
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
          altText: (options.altTextFallback || file.name).slice(0, 240),
        }),
      }).catch(() => null);
      if (regRes && !regRes.ok) {
        const regErr = (await regRes.json().catch(() => null)) as {
          error?: { message?: string };
        } | null;
        throw new Error(
          regErr?.error?.message || `Uploaded to Cloudinary, but failed to save ${file.name} to Media Library.`
        );
      }
    }

    uploaded.push(asset);
  }

  return uploaded;
}
