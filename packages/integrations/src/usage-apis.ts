import { createLogger } from "@repo/utils";

const logger = createLogger("integrations:usage-apis");

export interface NeonConsumptionSnapshot {
  configured: boolean;
  source: "provider_reported" | "unconfigured";
  projectId?: string;
  consumptionPeriodStart?: string;
  computeTimeSeconds?: number;
  activeTimeSeconds?: number;
  writtenDataBytes?: number;
  dataTransferBytes?: number;
  syntheticStorageBytes?: number;
  error?: string;
}

export interface CloudinaryUsageSnapshot {
  configured: boolean;
  source: "provider_reported" | "unconfigured";
  cloudName?: string;
  plan?: string;
  creditsUsed?: number;
  creditsLimit?: number;
  storageBytes?: number;
  bandwidthBytes?: number;
  transformationsUsed?: number;
  requestsCount?: number;
  error?: string;
}

export async function fetchNeonProjectUsage(): Promise<NeonConsumptionSnapshot> {
  const apiKey = process.env.NEON_API_KEY?.trim();
  const projectId = process.env.NEON_PROJECT_ID?.trim();

  if (!apiKey || !projectId) {
    return { configured: false, source: "unconfigured" };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(
      `https://console.neon.tech/api/v2/projects/${encodeURIComponent(projectId)}`,
      {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        cache: "no-store",
        signal: controller.signal,
      }
    );

    if (!res.ok) {
      return {
        configured: true,
        source: "unconfigured",
        projectId,
        error: `Neon API returned HTTP ${res.status}`,
      };
    }

    const body = (await res.json()) as {
      project?: {
        id?: string;
        consumption_period_start?: string;
        compute_time_seconds?: number;
        active_time_seconds?: number;
        written_data_bytes?: number;
        data_transfer_bytes?: number;
        synthetic_storage_size?: number;
      };
    };

    const p = body.project;
    if (!p) {
      return {
        configured: true,
        source: "unconfigured",
        projectId,
        error: "Malformed Neon project response",
      };
    }

    return {
      configured: true,
      source: "provider_reported",
      projectId: p.id ?? projectId,
      consumptionPeriodStart: p.consumption_period_start,
      computeTimeSeconds: p.compute_time_seconds ?? 0,
      activeTimeSeconds: p.active_time_seconds ?? 0,
      writtenDataBytes: p.written_data_bytes ?? 0,
      dataTransferBytes: p.data_transfer_bytes ?? 0,
      syntheticStorageBytes: p.synthetic_storage_size ?? 0,
    };
  } catch (err) {
    logger.warn("Neon usage API fetch failed cleanly", {
      error: err instanceof Error ? err.message : "unknown",
    });
    return {
      configured: true,
      source: "unconfigured",
      projectId,
      error: err instanceof Error ? err.message : "Failed to reach Neon API",
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchCloudinaryAccountUsage(): Promise<CloudinaryUsageSnapshot> {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  if (!cloudName || !apiKey || !apiSecret) {
    return { configured: false, source: "unconfigured" };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const basicToken = Buffer.from(`${apiKey}:${apiSecret}`, "utf8").toString("base64");
    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/usage`,
      {
        headers: {
          Accept: "application/json",
          Authorization: `Basic ${basicToken}`,
        },
        cache: "no-store",
        signal: controller.signal,
      }
    );

    if (!res.ok) {
      return {
        configured: true,
        source: "unconfigured",
        cloudName,
        error: `Cloudinary usage API returned HTTP ${res.status}`,
      };
    }

    const body = (await res.json()) as {
      plan?: string;
      credits?: { usage?: number; limit?: number };
      storage?: { usage?: number };
      bandwidth?: { usage?: number };
      transformations?: { usage?: number };
      requests?: number;
    };

    return {
      configured: true,
      source: "provider_reported",
      cloudName,
      plan: body.plan ?? "Free",
      creditsUsed: Number(body.credits?.usage ?? 0),
      creditsLimit: Number(body.credits?.limit ?? 25),
      storageBytes: Number(body.storage?.usage ?? 0),
      bandwidthBytes: Number(body.bandwidth?.usage ?? 0),
      transformationsUsed: Number(body.transformations?.usage ?? 0),
      requestsCount: Number(body.requests ?? 0),
    };
  } catch (err) {
    logger.warn("Cloudinary usage API fetch failed cleanly", {
      error: err instanceof Error ? err.message : "unknown",
    });
    return {
      configured: true,
      source: "unconfigured",
      cloudName,
      error: err instanceof Error ? err.message : "Failed to reach Cloudinary API",
    };
  } finally {
    clearTimeout(timer);
  }
}
