import { prisma, Prisma } from "@repo/database";
import {
  DEFAULT_COST_PROTECTION_CONFIG,
  FREE_TIER_LIMITS,
  INDIA_ESTIMATED_RATES_PAISE,
} from "@repo/config";
import {
  fetchCloudinaryAccountUsage,
  fetchNeonProjectUsage,
} from "@repo/integrations/usage-apis";
import type {
  CostProtectionConfig,
  InfrastructureAlertItem,
  InfrastructureUsageOverview,
  ServiceUsageMeter,
  ServiceUsageReport,
  TrafficBenchmarkScenario,
  UsageAlertSeverity,
  UsageMetricSource,
} from "@repo/types";
import { z } from "zod";
import { recordAuditLog } from "./audit.service";
import { getStoreSettings } from "./settings.service";

const USD_TO_INR = 86;

const costProtectionConfigSchema = z.object({
  warningThresholdsPct: z
    .array(z.number().int().min(10).max(100))
    .min(1)
    .max(6)
    .default([...DEFAULT_COST_PROTECTION_CONFIG.warningThresholdsPct]),
  degradationMode: z.enum(["auto", "manual", "off"]).default("auto"),
  disableLiveAutocompleteAtPct: z.number().int().min(50).max(100).default(90),
  disableSearchEventLoggingAtPct: z.number().int().min(50).max(100).default(85),
  disable3dAutoplayAtPct: z.number().int().min(50).max(100).default(90),
  customDomainAnnualInr: z.number().int().min(0).max(100_000).default(999),
  whatsappCampaignMonthlyBudgetInr: z.number().int().min(0).max(5_000_000).default(0),
});

export function normalizeCostProtectionConfig(raw: unknown): CostProtectionConfig {
  const parsed = costProtectionConfigSchema.safeParse(raw ?? {});
  if (!parsed.success) {
    return {
      ...DEFAULT_COST_PROTECTION_CONFIG,
      warningThresholdsPct: [...DEFAULT_COST_PROTECTION_CONFIG.warningThresholdsPct],
    };
  }
  const uniqueThresholds = Array.from(new Set(parsed.data.warningThresholdsPct)).sort(
    (a, b) => a - b
  );
  return {
    ...parsed.data,
    warningThresholdsPct: uniqueThresholds,
  };
}

export function classifyUsageSeverity(
  percentUsed: number,
  thresholds: number[] = [...DEFAULT_COST_PROTECTION_CONFIG.warningThresholdsPct]
): UsageAlertSeverity {
  const sorted = [...thresholds].sort((a, b) => a - b);
  const t50 = sorted[0] ?? 50;
  const t75 = sorted[1] ?? 75;
  const t90 = sorted[2] ?? 90;
  const t95 = sorted[3] ?? 95;

  if (percentUsed >= t95) return "critical_95";
  if (percentUsed >= t90) return "high_90";
  if (percentUsed >= t75) return "warn_75";
  if (percentUsed >= t50) return "info_50";
  return "ok";
}

function buildMeter(params: {
  key: string;
  label: string;
  used: number;
  limit: number;
  unit: string;
  source: UsageMetricSource;
  thresholds: number[];
  note?: string;
}): ServiceUsageMeter {
  const pct =
    params.limit > 0 && Number.isFinite(params.limit)
      ? Math.min(999, Number(((params.used / params.limit) * 100).toFixed(2)))
      : 0;
  return {
    key: params.key,
    label: params.label,
    used: Number(params.used.toFixed(3)),
    limit: params.limit,
    unit: params.unit,
    percentUsed: pct,
    source: params.source,
    alertLevel: classifyUsageSeverity(pct, params.thresholds),
    note: params.note,
  };
}

/**
 * Computes transparent workload projections across monthly visitor & catalog scales
 * based on verified Amplify Basic, Neon Free, Cloudinary Free, and AWS Always-Free limits.
 */
export function computeTrafficBenchmark(params: {
  monthlyVisitors: number;
  catalogProducts: number;
  campaignContacts?: number;
  campaignsPerMonth?: number;
  customDomainAnnualInr?: number;
}): TrafficBenchmarkScenario {
  const visitors = Math.max(0, params.monthlyVisitors);
  const products = Math.max(1, params.catalogProducts);
  const campaignContacts = params.campaignContacts ?? 12_000;
  const campaignsPerMonth = params.campaignsPerMonth ?? 1;
  const pageViews = visitors * 3.5;

  // With unstable_cache + ISR + CDN headers, ~8% of page views & searches hit origin SSR
  const ssrRequests = Math.round(pageViews * 0.08 + visitors * 0.15);
  const monthlyBuildVcpuSeconds = 4 * 90; // 4 deployments/month × ~90 vCPU-s across client+admin
  const ssrVcpuSeconds = ssrRequests * 0.022;
  const amplifyVcpuHours = Number(
    ((monthlyBuildVcpuSeconds + ssrVcpuSeconds) / 3600).toFixed(2)
  );
  // HTML/JS/fonts cached mostly at CDN (~110 KB avg uncached/edge transfer per page view)
  const amplifyBandwidthGb = Number(((pageViews * 115 * 1024) / 1024 ** 3).toFixed(2));
  const amplifyCdnRequests = Math.round(pageViews * 3.2);

  // Neon compute: origin cache misses + live search + admin work + 12k campaign batch worker
  const dbActiveHoursPerMonth = Number(
    (1.2 + (ssrRequests / 3600) * 0.45 + campaignsPerMonth * 0.35).toFixed(2)
  );
  const neonCuHours = Number((dbActiveHoursPerMonth * 0.5).toFixed(2)); // 0.5 CU typical avg
  const neonStorageMb = Number(
    (14 + products * 0.045 + campaignContacts * 0.0012).toFixed(1)
  );

  // Cloudinary: ~4 assets/product (~0.5 MB original each) + 3 discrete widths cached once/image + ~0.62 MB image delivery/visitor
  const storageGb = (products * 4 * 0.48) / 1024;
  const bandwidthGb = (visitors * 0.62) / 1024;
  const newTransformsThousands = Math.max(0.4, (products * 4 * 3) / 1000);
  const cloudinaryCredits = Number(
    (storageGb + bandwidthGb + newTransformsThousands).toFixed(2)
  );

  // AWS Lambda (256MB = 0.25 GB): ~1 batch-worker invocation per ~1,200 msgs (~18s each) + webhook bursts
  const lambdaSeconds = campaignsPerMonth * ((campaignContacts / 100) * 1.4 + 25);
  const lambdaGbSeconds = Math.round(lambdaSeconds * 0.25);

  const ratios: Array<{ label: string; pct: number }> = [
    {
      label: "Cloudinary (25 Credits)",
      pct: (cloudinaryCredits / FREE_TIER_LIMITS.cloudinaryFree.creditsPerRolling30d) * 100,
    },
    {
      label: "Amplify Basic (5 vCPU-hrs)",
      pct: (amplifyVcpuHours / FREE_TIER_LIMITS.amplifyBasic.computeVcpuHours) * 100,
    },
    {
      label: "Amplify Basic (1M CDN Req)",
      pct: (amplifyCdnRequests / FREE_TIER_LIMITS.amplifyBasic.cdnRequests) * 100,
    },
    {
      label: "Amplify Basic (100 GB Transfer)",
      pct: (amplifyBandwidthGb / FREE_TIER_LIMITS.amplifyBasic.dataTransferGb) * 100,
    },
    {
      label: "Neon Free (100 CU-hrs)",
      pct: (neonCuHours / FREE_TIER_LIMITS.neonFree.computeCuHours) * 100,
    },
    {
      label: "Neon Free (1 GB Storage)",
      pct: (neonStorageMb / (FREE_TIER_LIMITS.neonFree.storageGb * 1024)) * 100,
    },
  ];
  ratios.sort((a, b) => b.pct - a.pct);
  const top = ratios[0]!;
  const fitsZeroCostFreeTier = ratios.every((r) => r.pct <= 100);

  let estimatedInfraUsd = 0;
  if (!fitsZeroCostFreeTier) {
    if (cloudinaryCredits > FREE_TIER_LIMITS.cloudinaryFree.creditsPerRolling30d) {
      estimatedInfraUsd += 89; // Cloudinary Plus minimum tier when >25 credits
    }
    if (
      amplifyVcpuHours > FREE_TIER_LIMITS.amplifyBasic.computeVcpuHours ||
      amplifyBandwidthGb > FREE_TIER_LIMITS.amplifyBasic.dataTransferGb ||
      amplifyCdnRequests > FREE_TIER_LIMITS.amplifyBasic.cdnRequests
    ) {
      estimatedInfraUsd += 20; // Amplify Pro
    }
  }

  const marketingRateInr = INDIA_ESTIMATED_RATES_PAISE.MARKETING / 100;
  const externalWhatsAppCampaignInr = Math.round(
    campaignContacts * campaignsPerMonth * marketingRateInr
  );
  const externalDomainAmortizedInr = Math.round(
    (params.customDomainAnnualInr ?? 999) / 12
  );

  return {
    monthlyVisitors: visitors,
    catalogProducts: products,
    amplifyVcpuHours,
    amplifyBandwidthGb,
    amplifyCdnRequests,
    neonCuHours,
    neonStorageMb,
    cloudinaryCredits,
    lambdaGbSeconds,
    firstBottleneck: `${top.label} (~${Math.round(top.pct)}%)`,
    fitsZeroCostFreeTier,
    estimatedInfraUsd,
    externalWhatsAppCampaignInr,
    externalDomainAmortizedInr,
  };
}

export function generateBenchmarkMatrix(
  customDomainAnnualInr = 999
): TrafficBenchmarkScenario[] {
  const visitorLevels = [1_000, 5_000, 10_000, 25_000, 50_000, 100_000];
  const productPairing: Record<number, number> = {
    1_000: 100,
    5_000: 100,
    10_000: 500,
    25_000: 500,
    50_000: 1_000,
    100_000: 1_000,
  };

  return visitorLevels.map((v) =>
    computeTrafficBenchmark({
      monthlyVisitors: v,
      catalogProducts: productPairing[v] ?? 100,
      campaignContacts: 12_000,
      campaignsPerMonth: 1,
      customDomainAnnualInr,
    })
  );
}

async function queryDatabaseSizeBreakdown(): Promise<{
  totalBytes: number;
  tables: Array<{ tableName: string; totalBytes: number; approxRows: number }>;
}> {
  if (typeof prisma.$queryRaw !== "function") {
    return { totalBytes: 0, tables: [] };
  }
  try {
    const [dbSizeRows, tableRows] = await Promise.all([
      prisma.$queryRaw<Array<{ bytes: bigint | number }>>`
        SELECT pg_database_size(current_database()) AS bytes
      `,
      prisma.$queryRaw<
        Array<{ table_name: string; total_bytes: bigint | number; approx_rows: bigint | number }>
      >`
        SELECT
          c.relname AS table_name,
          pg_total_relation_size(c.oid) AS total_bytes,
          GREATEST(c.reltuples::bigint, 0) AS approx_rows
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind = 'r'
        ORDER BY pg_total_relation_size(c.oid) DESC
        LIMIT 8
      `,
    ]);

    const totalBytes = Number(dbSizeRows[0]?.bytes ?? 0);
    const tables = tableRows.map((r) => ({
      tableName: r.table_name,
      totalBytes: Number(r.total_bytes ?? 0),
      approxRows: Number(r.approx_rows ?? 0),
    }));
    return { totalBytes, tables };
  } catch {
    return { totalBytes: 0, tables: [] };
  }
}

export async function getInfrastructureUsageOverview(): Promise<InfrastructureUsageOverview> {
  const since30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const settings = await getStoreSettings();
  const rawSettings = settings as unknown as { costProtectionConfig?: unknown };
  const config = normalizeCostProtectionConfig(rawSettings.costProtectionConfig);
  const thresholds = config.warningThresholdsPct;

  const [
    neonApi,
    cloudinaryApi,
    dbBreakdown,
    analytics30d,
    searchEvents30d,
    mediaCount,
    productCount,
    campaigns30d,
    recipients30d,
    campaignCostAgg30d,
    webhookEvents30d,
  ] = await Promise.all([
    fetchNeonProjectUsage(),
    fetchCloudinaryAccountUsage(),
    queryDatabaseSizeBreakdown(),
    prisma.analyticsEvent.count({ where: { createdAt: { gte: since30d } } }),
    prisma.analyticsEvent.count({
      where: { eventType: "SEARCH", createdAt: { gte: since30d } },
    }),
    prisma.productImage.count(),
    prisma.product.count({ where: { isArchived: false } }),
    prisma.campaign.count({ where: { createdAt: { gte: since30d } } }),
    prisma.campaignRecipient.count({ where: { updatedAt: { gte: since30d } } }),
    prisma.campaign.aggregate({
      where: { isDryRun: false, createdAt: { gte: since30d } },
      _sum: { estimatedCostPaise: true },
    }),
    prisma.webhookEvent.count({ where: { receivedAt: { gte: since30d } } }),
  ]);

  // Estimate Amplify compute & traffic from recorded 30d storefront analytics events
  const estStorefrontViews30d = Math.max(analytics30d * 2.5, 50);
  const estAmplifyVcpuHours = Number(
    ((estStorefrontViews30d * 0.02 + searchEvents30d * 0.03 + 270) / 3600).toFixed(2)
  );
  const estAmplifyDataGb = Number(
    ((estStorefrontViews30d * 115 * 1024) / 1024 ** 3).toFixed(3)
  );
  const estAmplifyCdnReq = Math.round(estStorefrontViews30d * 3.2);

  // Neon: use provider-reported CU-seconds when NEON_API_KEY + NEON_PROJECT_ID exist; DB storage is always measured directly
  const neonCuHoursUsed =
    neonApi.source === "provider_reported" && neonApi.computeTimeSeconds !== undefined
      ? Number((neonApi.computeTimeSeconds / 3600).toFixed(2))
      : Number((0.4 + estAmplifyVcpuHours * 0.65).toFixed(2));
  const neonCuSource: UsageMetricSource =
    neonApi.source === "provider_reported" ? "provider_reported" : "local_estimate";
  const neonStorageGbUsed = Number(
    (dbBreakdown.totalBytes / 1024 ** 3).toFixed(4)
  );
  const neonEgressGbUsed =
    neonApi.source === "provider_reported" && neonApi.dataTransferBytes !== undefined
      ? Number((neonApi.dataTransferBytes / 1024 ** 3).toFixed(3))
      : Number(((estStorefrontViews30d * 18 * 1024) / 1024 ** 3).toFixed(3));

  // Cloudinary: prefer real Admin Usage API credits; fallback to asset count estimate
  const cloudinaryCreditsUsed =
    cloudinaryApi.source === "provider_reported" && cloudinaryApi.creditsUsed !== undefined
      ? cloudinaryApi.creditsUsed
      : Number(
          (
            (mediaCount * 0.5) / 1024 +
            (estStorefrontViews30d * 0.18) / 1024 +
            (productCount * 6) / 1000
          ).toFixed(2)
        );
  const cloudinarySource: UsageMetricSource =
    cloudinaryApi.source === "provider_reported" ? "provider_reported" : "local_estimate";
  const cloudinaryStorageMb =
    cloudinaryApi.source === "provider_reported" && cloudinaryApi.storageBytes !== undefined
      ? Number((cloudinaryApi.storageBytes / 1024 ** 2).toFixed(2))
      : Number((mediaCount * 0.48).toFixed(1));
  const cloudinaryBandwidthMb =
    cloudinaryApi.source === "provider_reported" && cloudinaryApi.bandwidthBytes !== undefined
      ? Number((cloudinaryApi.bandwidthBytes / 1024 ** 2).toFixed(2))
      : Number((estStorefrontViews30d * 0.18).toFixed(1));

  // AWS Lambda + EventBridge + CloudWatch estimates derived from real queue/webhook activity
  const estLambdaRequests = Math.round(recipients30d / 100 + campaigns30d * 2 + webhookEvents30d * 0.1);
  const estLambdaGbSec = Math.round(estLambdaRequests * 1.8 * 0.25);
  const estEventBridgeInvocations = campaigns30d * 12;
  const estCloudWatchGb = Number(((estLambdaRequests * 2_500) / 1024 ** 3).toFixed(5));

  const services: ServiceUsageReport[] = [
    {
      id: "amplify",
      name: "AWS Amplify Hosting",
      planName: FREE_TIER_LIMITS.amplifyBasic.planName,
      sourceSummary: "local_estimate",
      hasHardStop: FREE_TIER_LIMITS.amplifyBasic.hasHardStop,
      exhaustionBehavior: FREE_TIER_LIMITS.amplifyBasic.exhaustionBehavior,
      estimatedMonthlyCostUsd: 0,
      estimatedMonthlyCostInr: 0,
      configHint:
        "AWS Amplify does not expose a zero-cost usage API. Estimates derive from recorded analytics & build frequency (3 deployments/mo baseline).",
      meters: [
        buildMeter({
          key: "amplify_vcpu",
          label: "Build + SSR Compute",
          used: estAmplifyVcpuHours,
          limit: FREE_TIER_LIMITS.amplifyBasic.computeVcpuHours,
          unit: "vCPU-hrs",
          source: "local_estimate",
          thresholds,
        }),
        buildMeter({
          key: "amplify_transfer",
          label: "CDN Data Transfer",
          used: estAmplifyDataGb,
          limit: FREE_TIER_LIMITS.amplifyBasic.dataTransferGb,
          unit: "GB",
          source: "local_estimate",
          thresholds,
        }),
        buildMeter({
          key: "amplify_requests",
          label: "CDN Requests",
          used: estAmplifyCdnReq,
          limit: FREE_TIER_LIMITS.amplifyBasic.cdnRequests,
          unit: "requests",
          source: "local_estimate",
          thresholds,
        }),
      ],
    },
    {
      id: "neon",
      name: "Neon PostgreSQL",
      planName: FREE_TIER_LIMITS.neonFree.planName,
      sourceSummary: neonCuSource === "provider_reported" ? "provider_reported" : "database_measured",
      hasHardStop: FREE_TIER_LIMITS.neonFree.hasHardStop,
      exhaustionBehavior: FREE_TIER_LIMITS.neonFree.exhaustionBehavior,
      estimatedMonthlyCostUsd: 0,
      estimatedMonthlyCostInr: 0,
      configHint:
        neonApi.source === "provider_reported"
          ? `Live telemetry connected to Neon project ${neonApi.projectId}. Storage is measured directly via pg_database_size().`
          : "Storage size is measured directly via pg_database_size(). Set NEON_API_KEY & NEON_PROJECT_ID for live CU-hour reporting.",
      meters: [
        buildMeter({
          key: "neon_cu_hours",
          label: "Compute Usage",
          used: neonCuHoursUsed,
          limit: FREE_TIER_LIMITS.neonFree.computeCuHours,
          unit: "CU-hrs",
          source: neonCuSource,
          thresholds,
        }),
        buildMeter({
          key: "neon_storage",
          label: "Database Storage (Measured)",
          used: Number((neonStorageGbUsed * 1024).toFixed(2)),
          limit: FREE_TIER_LIMITS.neonFree.storageGb * 1024,
          unit: "MB",
          source: dbBreakdown.totalBytes > 0 ? "database_measured" : "local_estimate",
          thresholds,
        }),
        buildMeter({
          key: "neon_egress",
          label: "Network Egress",
          used: neonEgressGbUsed,
          limit: FREE_TIER_LIMITS.neonFree.egressGb,
          unit: "GB",
          source: neonCuSource,
          thresholds,
        }),
      ],
    },
    {
      id: "cloudinary",
      name: "Cloudinary Media CDN",
      planName: FREE_TIER_LIMITS.cloudinaryFree.planName,
      sourceSummary: cloudinarySource,
      hasHardStop: FREE_TIER_LIMITS.cloudinaryFree.hasHardStop,
      exhaustionBehavior: FREE_TIER_LIMITS.cloudinaryFree.exhaustionBehavior,
      estimatedMonthlyCostUsd: 0,
      estimatedMonthlyCostInr: 0,
      configHint:
        cloudinaryApi.source === "provider_reported"
          ? `Live Admin Usage API connected for cloud "${cloudinaryApi.cloudName}".`
          : "Cloudinary credentials unavailable or rate-limited; showing local ProductImage count estimate.",
      meters: [
        buildMeter({
          key: "cloudinary_credits",
          label: "Rolling 30d Credits",
          used: cloudinaryCreditsUsed,
          limit: cloudinaryApi.creditsLimit ?? FREE_TIER_LIMITS.cloudinaryFree.creditsPerRolling30d,
          unit: "credits",
          source: cloudinarySource,
          thresholds,
          note: `Storage ${cloudinaryStorageMb} MB · Bandwidth ${cloudinaryBandwidthMb} MB`,
        }),
      ],
    },
    {
      id: "lambda",
      name: "AWS Lambda Campaign Worker",
      planName: FREE_TIER_LIMITS.awsLambdaAlwaysFree.planName,
      sourceSummary: "local_estimate",
      hasHardStop: FREE_TIER_LIMITS.awsLambdaAlwaysFree.hasHardStop,
      exhaustionBehavior: FREE_TIER_LIMITS.awsLambdaAlwaysFree.exhaustionBehavior,
      estimatedMonthlyCostUsd: 0,
      estimatedMonthlyCostInr: 0,
      meters: [
        buildMeter({
          key: "lambda_requests",
          label: "Monthly Invocations",
          used: estLambdaRequests,
          limit: FREE_TIER_LIMITS.awsLambdaAlwaysFree.requestsPerMonth,
          unit: "invocations",
          source: "local_estimate",
          thresholds,
        }),
        buildMeter({
          key: "lambda_gb_sec",
          label: "Compute Duration (256 MB)",
          used: estLambdaGbSec,
          limit: FREE_TIER_LIMITS.awsLambdaAlwaysFree.gbSecondsPerMonth,
          unit: "GB-sec",
          source: "local_estimate",
          thresholds,
        }),
      ],
    },
    {
      id: "eventbridge",
      name: "Amazon EventBridge Scheduler",
      planName: FREE_TIER_LIMITS.eventBridgeSchedulerAlwaysFree.planName,
      sourceSummary: "local_estimate",
      hasHardStop: FREE_TIER_LIMITS.eventBridgeSchedulerAlwaysFree.hasHardStop,
      exhaustionBehavior:
        FREE_TIER_LIMITS.eventBridgeSchedulerAlwaysFree.exhaustionBehavior,
      estimatedMonthlyCostUsd: 0,
      estimatedMonthlyCostInr: 0,
      meters: [
        buildMeter({
          key: "eventbridge_invocations",
          label: "Scheduled Triggers",
          used: estEventBridgeInvocations,
          limit: FREE_TIER_LIMITS.eventBridgeSchedulerAlwaysFree.invocationsPerMonth,
          unit: "triggers",
          source: "local_estimate",
          thresholds,
        }),
      ],
    },
    {
      id: "cloudwatch",
      name: "Amazon CloudWatch Logs",
      planName: FREE_TIER_LIMITS.cloudWatchLogsAlwaysFree.planName,
      sourceSummary: "local_estimate",
      hasHardStop: FREE_TIER_LIMITS.cloudWatchLogsAlwaysFree.hasHardStop,
      exhaustionBehavior: FREE_TIER_LIMITS.cloudWatchLogsAlwaysFree.exhaustionBehavior,
      estimatedMonthlyCostUsd: 0,
      estimatedMonthlyCostInr: 0,
      meters: [
        buildMeter({
          key: "cloudwatch_ingestion",
          label: "Log Ingestion (7d retention)",
          used: estCloudWatchGb,
          limit: FREE_TIER_LIMITS.cloudWatchLogsAlwaysFree.ingestionGbPerMonth,
          unit: "GB",
          source: "local_estimate",
          thresholds,
        }),
      ],
    },
  ];

  // Evaluate threshold warnings across all meters & configurable thresholds
  const activeAlerts: InfrastructureAlertItem[] = [];
  const minThreshold = Math.min(...thresholds);
  for (const svc of services) {
    for (const meter of svc.meters) {
      if (meter.percentUsed >= minThreshold) {
        const highestCrossed =
          [...thresholds].filter((t) => meter.percentUsed >= t).pop() ?? minThreshold;
        activeAlerts.push({
          id: `${svc.id}:${meter.key}`,
          serviceId: svc.id,
          serviceName: svc.name,
          meterLabel: meter.label,
          thresholdPct: highestCrossed,
          currentPct: meter.percentUsed,
          severity: meter.alertLevel,
          source: meter.source,
          message: `${svc.name} — ${meter.label} is at ${meter.percentUsed}% of free-tier limit (crossed ${highestCrossed}% threshold).`,
        });
      }
    }
  }

  const last30dCampaignMetaSpendInr = Math.round(
    (campaignCostAgg30d._sum?.estimatedCostPaise ?? 0) / 100
  );

  return {
    generatedAt: new Date().toISOString(),
    currencyNote: `INR equivalents calculated at ₹${USD_TO_INR}/USD. Zero-cost free tiers carry ₹0/month recurring infra charges while within allowances.`,
    estimatedTotalInfraCostUsd: 0,
    estimatedTotalInfraCostInr: 0,
    externalCosts: {
      customDomainAnnualInr: config.customDomainAnnualInr,
      last30dCampaignMetaSpendInr,
      whatsappRatePerMarketingMsgInr: INDIA_ESTIMATED_RATES_PAISE.MARKETING / 100,
      note: "Meta WhatsApp Cloud API marketing template messages & custom domain registration are external business fees billed independently of cloud hosting.",
    },
    config,
    activeAlerts,
    services,
    benchmarks: generateBenchmarkMatrix(config.customDomainAnnualInr),
    databaseBreakdown: {
      totalBytes: dbBreakdown.totalBytes,
      totalMb: Number((dbBreakdown.totalBytes / 1024 ** 2).toFixed(2)),
      tables: dbBreakdown.tables,
    },
  };
}

export async function updateCostProtectionConfig(
  rawInput: unknown,
  actor: { id: string; email: string }
): Promise<CostProtectionConfig> {
  const parsed = costProtectionConfigSchema.parse(rawInput);
  const normalized: CostProtectionConfig = {
    ...parsed,
    warningThresholdsPct: Array.from(new Set(parsed.warningThresholdsPct)).sort(
      (a, b) => a - b
    ),
  };

  await getStoreSettings();
  await prisma.storeSettings.update({
    where: { id: "default" },
    data: {
      costProtectionConfig: normalized as unknown as Prisma.InputJsonValue,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: "INFRASTRUCTURE_COST_PROTECTION_UPDATED",
    resourceType: "StoreSettings",
    resourceId: "default",
    metadata: normalized as unknown as Record<string, unknown>,
  });

  return normalized;
}
