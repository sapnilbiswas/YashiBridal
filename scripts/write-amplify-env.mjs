import fs from "node:fs";
import path from "node:path";

const target = process.argv[2];
if (target !== "client" && target !== "admin") {
  console.error("Usage: node scripts/write-amplify-env.mjs <client|admin>");
  process.exit(1);
}

if (!process.env.DATABASE_URL?.trim()) {
  console.error(`ERROR: DATABASE_URL is missing in ${target} Amplify environment settings.`);
  process.exit(1);
}

if (target === "admin" && !process.env.BETTER_AUTH_SECRET?.trim()) {
  console.error("ERROR: BETTER_AUTH_SECRET is missing in admin Amplify environment settings.");
  process.exit(1);
}

const clientKeys = [
  ["NODE_ENV", "production"],
  ["DATABASE_URL", ""],
  ["DB_POOL_MAX", "3"],
  ["NEXT_PUBLIC_APP_URL", "https://www.example.com"],
  ["CLOUDINARY_CLOUD_NAME", ""],
  ["REVALIDATION_SECRET", ""],
  ["ELASTICSEARCH_URL", ""],
  ["ELASTICSEARCH_CLOUD_ID", ""],
  ["ELASTICSEARCH_API_KEY", ""],
  ["ELASTICSEARCH_INDEX_PREFIX", "yashi_products"],
  ["ELASTICSEARCH_TIMEOUT_MS", "2500"],
  ["ANALYTICS_ENABLED", "true"],
];

const adminKeys = [
  ["NODE_ENV", "production"],
  ["DATABASE_URL", ""],
  ["DB_POOL_MAX", "3"],
  ["BETTER_AUTH_SECRET", ""],
  ["BETTER_AUTH_URL", "https://admin.example.com"],
  ["BETTER_AUTH_TRUSTED_ORIGINS", "https://admin.example.com"],
  ["NEXT_PUBLIC_APP_URL", "https://admin.example.com"],
  ["STOREFRONT_URL", "https://www.example.com"],
  ["REVALIDATION_SECRET", ""],
  ["CLOUDINARY_CLOUD_NAME", ""],
  ["CLOUDINARY_API_KEY", ""],
  ["CLOUDINARY_API_SECRET", ""],
  ["WHATSAPP_ACCESS_TOKEN", ""],
  ["WHATSAPP_PHONE_NUMBER_ID", ""],
  ["WHATSAPP_BUSINESS_ACCOUNT_ID", ""],
  ["WHATSAPP_VERIFY_TOKEN", ""],
  ["WHATSAPP_APP_SECRET", ""],
  ["WHATSAPP_GRAPH_API_VERSION", "v24.0"],
  ["WHATSAPP_SEND_MODE", "live"],
  ["CRON_SECRET", ""],
  ["CAMPAIGN_WORKER_LAMBDA_NAME", ""],
  ["AWS_LAMBDA_ACCESS_KEY_ID", ""],
  ["AWS_LAMBDA_SECRET_ACCESS_KEY", ""],
  ["ELASTICSEARCH_URL", ""],
  ["ELASTICSEARCH_CLOUD_ID", ""],
  ["ELASTICSEARCH_API_KEY", ""],
  ["ELASTICSEARCH_INDEX_PREFIX", "yashi_products"],
  ["ELASTICSEARCH_TIMEOUT_MS", "2500"],
];

const selected = target === "client" ? clientKeys : adminKeys;
const lines = selected.map(([key, fallback]) => {
  const val = process.env[key] !== undefined && process.env[key] !== "" ? process.env[key] : fallback;
  const escaped = String(val).replace(/\r?\n/g, "");
  return `${key}=${escaped}`;
});

const outPath = path.resolve(process.cwd(), target, ".env.production");
fs.writeFileSync(outPath, `${lines.join("\n")}\n`, { encoding: "utf8" });
console.log(`Wrote ${selected.length} runtime environment keys to ${target}/.env.production`);
