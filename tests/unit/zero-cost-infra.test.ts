import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  classifyUsageSeverity,
  computeTrafficBenchmark,
  generateBenchmarkMatrix,
} from "../../packages/services/src/infrastructure.service";

describe("Zero-Cost Infrastructure & Benchmarks", () => {
  const origEnv = { ...process.env };

  beforeEach(() => {
    vi.resetModules();
    process.env = { ...origEnv };
  });

  afterEach(() => {
    process.env = origEnv;
    vi.restoreAllMocks();
  });

  it("classifies configurable 50%, 75%, 90%, and 95% threshold alerts accurately", () => {
    expect(classifyUsageSeverity(12)).toBe("ok");
    expect(classifyUsageSeverity(50)).toBe("info_50");
    expect(classifyUsageSeverity(76)).toBe("warn_75");
    expect(classifyUsageSeverity(91)).toBe("high_90");
    expect(classifyUsageSeverity(96)).toBe("critical_95");
  });

  it("computes deterministic benchmark scenarios across 1k to 100k monthly visitors", () => {
    const matrix = generateBenchmarkMatrix(999);
    expect(matrix).toHaveLength(6);
    expect(matrix.map((r) => r.monthlyVisitors)).toEqual([
      1000, 5000, 10000, 25000, 50000, 100000,
    ]);

    const lowTraffic = matrix[0]!;
    expect(lowTraffic.fitsZeroCostFreeTier).toBe(true);
    expect(lowTraffic.estimatedInfraUsd).toBe(0);
    expect(lowTraffic.externalWhatsAppCampaignInr).toBeGreaterThan(0);

    const heavyTraffic = matrix[5]!;
    expect(heavyTraffic.fitsZeroCostFreeTier).toBe(false);
    expect(heavyTraffic.firstBottleneck).toContain("Cloudinary");

    const custom500 = computeTrafficBenchmark({
      monthlyVisitors: 10000,
      catalogProducts: 500,
      campaignContacts: 12000,
      campaignsPerMonth: 1,
    });
    expect(custom500.fitsZeroCostFreeTier).toBe(true);
  });

  it("keeps /api/health shallow by default for Neon scale-to-zero and runs SELECT 1 only on ?db=1", async () => {
    const queryRawMock = vi.fn().mockResolvedValue([{ "?column?": 1 }]);
    vi.doMock("@repo/database", () => ({
      prisma: { $queryRaw: queryRawMock },
      Prisma: {},
    }));

    const clientHealth = await import("../../client/src/app/api/health/route");
    const adminHealth = await import("../../admin/src/app/api/health/route");

    const shallowRes = await clientHealth.GET(
      new NextRequest("http://localhost:3000/api/health")
    );
    expect(shallowRes.status).toBe(200);
    expect(await shallowRes.json()).toMatchObject({
      status: "ok",
      database: "skipped_for_scale_to_zero",
    });
    expect(queryRawMock).not.toHaveBeenCalled();

    const deepClientRes = await clientHealth.GET(
      new NextRequest("http://localhost:3000/api/health?db=1")
    );
    expect(deepClientRes.status).toBe(200);
    expect(await deepClientRes.json()).toMatchObject({
      status: "ok",
      database: "connected",
    });
    expect(queryRawMock).toHaveBeenCalledTimes(1);

    const shallowAdminRes = await adminHealth.GET(
      new NextRequest("http://localhost:3001/api/health")
    );
    expect(shallowAdminRes.status).toBe(200);
    expect(await shallowAdminRes.json()).toMatchObject({
      status: "ok",
      database: "skipped_for_scale_to_zero",
    });
    expect(queryRawMock).toHaveBeenCalledTimes(1);
  });

  it("distinguishes provider_reported, database_measured, and local_estimate sources in overview", async () => {
    vi.doMock("@repo/database", () => ({
      prisma: {
        $queryRaw: vi
          .fn()
          .mockResolvedValueOnce([{ bytes: BigInt(45 * 1024 * 1024) }])
          .mockResolvedValueOnce([
            {
              table_name: "Product",
              total_bytes: BigInt(12 * 1024 * 1024),
              approx_rows: BigInt(500),
            },
          ]),
        storeSettings: {
          findUnique: vi.fn().mockResolvedValue({
            id: "default",
            costProtectionConfig: { warningThresholdsPct: [50, 75, 90, 95] },
          }),
          update: vi.fn().mockResolvedValue({}),
        },
        analyticsEvent: { count: vi.fn().mockResolvedValue(420) },
        productImage: { count: vi.fn().mockResolvedValue(220) },
        product: { count: vi.fn().mockResolvedValue(100) },
        campaign: {
          count: vi.fn().mockResolvedValue(1),
          aggregate: vi.fn().mockResolvedValue({ _sum: { estimatedCostPaise: 1032000 } }),
        },
        campaignRecipient: { count: vi.fn().mockResolvedValue(12000) },
        webhookEvent: { count: vi.fn().mockResolvedValue(800) },
        auditLog: { create: vi.fn().mockResolvedValue({}) },
      },
      Prisma: {},
    }));

    vi.doMock("@repo/integrations/usage-apis", () => ({
      fetchNeonProjectUsage: vi.fn().mockResolvedValue({
        configured: true,
        source: "provider_reported",
        projectId: "flat-hill-50228294",
        computeTimeSeconds: 187200, // 52 hours -> 52% of 100 CU-hrs -> info_50 alert
        dataTransferBytes: 500 * 1024 * 1024,
      }),
      fetchCloudinaryAccountUsage: vi.fn().mockResolvedValue({
        configured: true,
        source: "provider_reported",
        cloudName: "testcloud",
        creditsUsed: 19.5, // 78% of 25 -> warn_75 alert
        creditsLimit: 25,
        storageBytes: 120 * 1024 * 1024,
        bandwidthBytes: 450 * 1024 * 1024,
      }),
    }));

    const { getInfrastructureUsageOverview } = await import(
      "../../packages/services/src/infrastructure.service"
    );
    const overview = await getInfrastructureUsageOverview();

    const neon = overview.services.find((s) => s.id === "neon")!;
    const cloudinary = overview.services.find((s) => s.id === "cloudinary")!;
    const amplify = overview.services.find((s) => s.id === "amplify")!;

    expect(neon.sourceSummary).toBe("provider_reported");
    expect(neon.meters.find((m) => m.key === "neon_storage")?.source).toBe(
      "database_measured"
    );
    expect(cloudinary.sourceSummary).toBe("provider_reported");
    expect(amplify.sourceSummary).toBe("local_estimate");
    expect(overview.externalCosts.last30dCampaignMetaSpendInr).toBe(10320);

    // Should raise both Neon 52% (threshold 50) and Cloudinary 78% (threshold 75) alerts
    expect(overview.activeAlerts.some((a) => a.serviceId === "neon" && a.thresholdPct === 50)).toBe(
      true
    );
    expect(
      overview.activeAlerts.some((a) => a.serviceId === "cloudinary" && a.thresholdPct === 75)
    ).toBe(true);
  });
});
