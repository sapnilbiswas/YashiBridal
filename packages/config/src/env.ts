import { z } from "zod";

const nonEmptyUrl = z.string().url().optional().or(z.literal(""));

export const clientEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  DB_POOL_MAX: z.coerce.number().int().min(1).max(20).optional(),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(""),
  REVALIDATION_SECRET: z.string().optional().default(""),
  ELASTICSEARCH_URL: nonEmptyUrl.default(""),
  ELASTICSEARCH_CLOUD_ID: z.string().optional().default(""),
  ELASTICSEARCH_API_KEY: z.string().optional().default(""),
  ELASTICSEARCH_USERNAME: z.string().optional().default(""),
  ELASTICSEARCH_PASSWORD: z.string().optional().default(""),
  ELASTICSEARCH_INDEX_PREFIX: z.string().default("yashi_products"),
  ELASTICSEARCH_TIMEOUT_MS: z.coerce.number().int().min(300).max(15000).default(2500),
  ANALYTICS_ENABLED: z
    .string()
    .optional()
    .transform((val) => val !== "false"),
});

export const adminEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  DB_POOL_MAX: z.coerce.number().int().min(1).max(20).optional(),
  BETTER_AUTH_SECRET: z
    .string()
    .min(16, "BETTER_AUTH_SECRET must be at least 16 characters"),
  BETTER_AUTH_URL: z.string().url().default("http://localhost:3001"),
  BETTER_AUTH_TRUSTED_ORIGINS: z.string().optional().default(""),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3001"),
  STOREFRONT_URL: nonEmptyUrl.default("http://localhost:3000"),
  REVALIDATION_SECRET: z.string().optional().default(""),
  ELASTICSEARCH_URL: nonEmptyUrl.default(""),
  ELASTICSEARCH_CLOUD_ID: z.string().optional().default(""),
  ELASTICSEARCH_API_KEY: z.string().optional().default(""),
  ELASTICSEARCH_USERNAME: z.string().optional().default(""),
  ELASTICSEARCH_PASSWORD: z.string().optional().default(""),
  ELASTICSEARCH_INDEX_PREFIX: z.string().default("yashi_products"),
  ELASTICSEARCH_TIMEOUT_MS: z.coerce.number().int().min(300).max(15000).default(2500),
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(""),
  CLOUDINARY_API_KEY: z.string().optional().default(""),
  CLOUDINARY_API_SECRET: z.string().optional().default(""),
  WHATSAPP_ACCESS_TOKEN: z.string().optional().default(""),
  WHATSAPP_PHONE_NUMBER_ID: z.string().optional().default(""),
  WHATSAPP_BUSINESS_ACCOUNT_ID: z.string().optional().default(""),
  WHATSAPP_VERIFY_TOKEN: z.string().optional().default(""),
  WHATSAPP_APP_SECRET: z.string().optional().default(""),
  WHATSAPP_GRAPH_API_VERSION: z.string().default("v24.0"),
  WHATSAPP_SEND_MODE: z.enum(["live", "mock"]).default("mock"),
  CRON_SECRET: z.string().optional().default(""),
  NEON_API_KEY: z.string().optional().default(""),
  NEON_PROJECT_ID: z.string().optional().default(""),
});

export const workerEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  DB_POOL_MAX: z.coerce.number().int().min(1).max(20).optional(),
  WHATSAPP_ACCESS_TOKEN: z.string().optional().default(""),
  WHATSAPP_PHONE_NUMBER_ID: z.string().optional().default(""),
  WHATSAPP_BUSINESS_ACCOUNT_ID: z.string().optional().default(""),
  WHATSAPP_GRAPH_API_VERSION: z.string().default("v24.0"),
  WHATSAPP_SEND_MODE: z.enum(["live", "mock"]).default("mock"),
  CAMPAIGN_BATCH_SIZE: z.coerce.number().int().min(1).max(500).default(100),
  CAMPAIGN_CONCURRENCY: z.coerce.number().int().min(1).max(25).default(5),
  CAMPAIGN_MAX_RETRIES: z.coerce.number().int().min(0).max(10).default(3),
  CAMPAIGN_LAMBDA_MAX_BATCHES: z.coerce.number().int().min(1).max(50).default(15),
});

export function validateWhatsAppSendMode(
  nodeEnv: string,
  sendMode: "live" | "mock",
  accessToken?: string,
  phoneNumberId?: string
): { mode: "live" | "mock"; configured: boolean; warning?: string } {
  const hasCredentials = Boolean(accessToken && phoneNumberId);
  if (nodeEnv === "production" && sendMode === "mock") {
    throw new Error(
      "WHATSAPP_SEND_MODE=mock is prohibited in production. Configure live WhatsApp Cloud API credentials."
    );
  }
  if (sendMode === "live" && !hasCredentials) {
    if (nodeEnv === "production") {
      throw new Error(
        "WHATSAPP_SEND_MODE=live requires WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID."
      );
    }
    return {
      mode: "mock",
      configured: false,
      warning: "Live credentials missing in non-production; explicit dev mock mode active.",
    };
  }
  return { mode: sendMode, configured: hasCredentials };
}
