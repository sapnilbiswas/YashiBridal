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
  };

  const uploaded: UploadedCloudinaryAsset[] = [];

  for (const file of list) {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("api_key", sig.apiKey);
    fd.append("timestamp", String(sig.timestamp));
    fd.append("signature", sig.signature);
    fd.append("folder", sig.folder);

    const uploadRes = await fetch(
      `https://api.cloudinary.com/v1_1/${sig.cloudName}/auto/upload`,
      { method: "POST", body: fd }
    );
    if (!uploadRes.ok) {
      throw new Error(`Cloudinary upload failed for ${file.name}`);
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
      width: data.width ?? 1200,
      height: data.height ?? 1500,
      format: data.format ?? "jpg",
      fileSizeBytes: data.bytes ?? file.size,
    };

    if (options.registerInLibrary !== false) {
      await fetch("/api/media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...asset,
          altText: options.altTextFallback || file.name,
        }),
      }).catch(() => null);
    }

    uploaded.push(asset);
  }

  return uploaded;
}
