import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("Next.js API Route Handlers (client & admin)", () => {
  const origEnv = { ...process.env };

  beforeEach(() => {
    vi.resetModules();
    process.env = { ...origEnv };
  });

  afterEach(() => {
    process.env = origEnv;
    vi.restoreAllMocks();
  });

  it("client POST /api/revalidate rejects unauthorized secret and accepts valid HMAC secret", async () => {
    const revalidateTagMock = vi.fn();
    const revalidatePathMock = vi.fn();

    vi.doMock("next/cache", () => ({
      revalidateTag: revalidateTagMock,
      revalidatePath: revalidatePathMock,
    }));

    process.env.REVALIDATION_SECRET = "super-secret-revalidation-key";
    const { POST } = await import("../../client/src/app/api/revalidate/route");

    const badReq = new NextRequest("http://localhost:3000/api/revalidate", {
      method: "POST",
      headers: { "x-revalidation-secret": "wrong", "content-type": "application/json" },
      body: JSON.stringify({ tags: ["storefront:products"], paths: ["/products"] }),
    });
    const badRes = await POST(badReq);
    expect(badRes.status).toBe(401);

    const okReq = new NextRequest("http://localhost:3000/api/revalidate", {
      method: "POST",
      headers: {
        "x-revalidation-secret": "super-secret-revalidation-key",
        "content-type": "application/json",
      },
      body: JSON.stringify({ tags: ["storefront:products"], paths: ["/products"], reason: "test" }),
    });
    const okRes = await POST(okReq);
    expect(okRes.status).toBe(200);
    expect(await okRes.json()).toMatchObject({ revalidated: true });
    expect(revalidateTagMock).toHaveBeenCalledWith("storefront:products", "max");
    expect(revalidatePathMock).toHaveBeenCalledWith("/products");

    // Accepts valid HMAC-SHA256 timestamped signature and rejects expired replay timestamp
    const signedBody = JSON.stringify({ tags: ["storefront:settings"], paths: ["/"], reason: "hmac" });
    const ts = Date.now().toString();
    const sig = `sha256=${crypto
      .createHmac("sha256", "super-secret-revalidation-key")
      .update(`${ts}.${signedBody}`)
      .digest("hex")}`;

    const hmacOkReq = new NextRequest("http://localhost:3000/api/revalidate", {
      method: "POST",
      headers: {
        "x-revalidation-timestamp": ts,
        "x-revalidation-signature": sig,
        "content-type": "application/json",
      },
      body: signedBody,
    });
    expect((await POST(hmacOkReq)).status).toBe(200);

    const staleTs = String(Date.now() - 10 * 60 * 1000);
    const staleSig = `sha256=${crypto
      .createHmac("sha256", "super-secret-revalidation-key")
      .update(`${staleTs}.${signedBody}`)
      .digest("hex")}`;
    const staleReq = new NextRequest("http://localhost:3000/api/revalidate", {
      method: "POST",
      headers: {
        "x-revalidation-timestamp": staleTs,
        "x-revalidation-signature": staleSig,
        "content-type": "application/json",
      },
      body: signedBody,
    });
    expect((await POST(staleReq)).status).toBe(401);
  });

  it("client GET /api/search returns autocomplete payload with CDN cache header", async () => {
    const searchMock = vi.fn().mockResolvedValue({
      query: "zardozi",
      categories: [],
      collections: [],
      attributes: [],
      products: [{ id: "p1", slug: "lehenga", name: "Lehenga" }],
    });

    vi.doMock("next/cache", () => ({
      unstable_cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
      revalidateTag: vi.fn(),
      revalidatePath: vi.fn(),
    }));
    vi.doMock("@repo/services", () => ({
      discoverProducts: vi.fn(),
      getHomepageSections: vi.fn(),
      getPublicCategoryBySlug: vi.fn(),
      getPublicCollectionBySlug: vi.fn(),
      getPublicProductBySlug: vi.fn(),
      getStoreSettings: vi.fn(),
      listPublicCategories: vi.fn(),
      listPublicCollections: vi.fn(),
      listPublicFilterFacets: vi.fn(),
      listPublicProducts: vi.fn(),
      searchCatalogueAutocompleteEnhanced: searchMock,
    }));

    const { GET } = await import("../../client/src/app/api/search/route");
    const req = new NextRequest("http://localhost:3000/api/search?q=zardozi");
    const res = await GET(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("s-maxage=120");
    expect((await res.json()).products).toHaveLength(1);
    expect(searchMock).toHaveBeenCalledWith("zardozi");
  });

  it("client POST /api/analytics/event respects ANALYTICS_ENABLED toggle and rejects malformed body", async () => {
    const recordMock = vi.fn().mockResolvedValue({ id: "ev_1" });
    vi.doMock("@repo/services", () => ({ recordAnalyticsEvent: recordMock }));

    process.env.ANALYTICS_ENABLED = "false";
    const { POST } = await import("../../client/src/app/api/analytics/event/route");
    const offRes = await POST(
      new NextRequest("http://localhost:3000/api/analytics/event", {
        method: "POST",
        body: JSON.stringify({ eventType: "PRODUCT_VIEW" }),
      })
    );
    expect(await offRes.json()).toEqual({ ok: true, disabled: true });
    expect(recordMock).not.toHaveBeenCalled();

    process.env.ANALYTICS_ENABLED = "true";
    const onRes = await POST(
      new NextRequest("http://localhost:3000/api/analytics/event", {
        method: "POST",
        body: JSON.stringify({ eventType: "WHATSAPP_ORDER_CLICK", productId: "prod_1" }),
      })
    );
    expect(onRes.status).toBe(202);
    expect(recordMock).toHaveBeenCalledTimes(1);
  });

  it("client POST /api/subscribe blocks when subscriptions disabled and persists explicit consent", async () => {
    const getSettingsMock = vi
      .fn()
      .mockResolvedValueOnce({ subscriptionEnabled: false })
      .mockResolvedValueOnce({ subscriptionEnabled: true });
    const subscribeMock = vi.fn().mockResolvedValue({ id: "c_1" });

    vi.doMock("@repo/services", () => ({
      getStoreSettings: getSettingsMock,
      recordPublicMarketingSubscription: subscribeMock,
    }));

    const { POST } = await import("../../client/src/app/api/subscribe/route");

    const disabledRes = await POST(
      new NextRequest("http://localhost:3000/api/subscribe", {
        method: "POST",
        body: JSON.stringify({}),
      })
    );
    expect(disabledRes.status).toBe(403);

    const okRes = await POST(
      new NextRequest("http://localhost:3000/api/subscribe", {
        method: "POST",
        body: JSON.stringify({ name: "Meera", phone: "9876543210", explicitConsent: true }),
      })
    );
    expect(okRes.status).toBe(201);
    expect(subscribeMock).toHaveBeenCalledTimes(1);
  });

  it("admin WhatsApp webhook GET/POST enforces Meta verification challenge & HMAC signature", async () => {
    const processMock = vi.fn().mockResolvedValue({ processedEvents: 1, skippedDuplicates: 0 });
    vi.doMock("@repo/services", () => ({ processWhatsAppWebhookPayload: processMock }));

    process.env.WHATSAPP_VERIFY_TOKEN = "my_verify_token";
    process.env.WHATSAPP_APP_SECRET = "my_app_secret";

    const { GET, POST } = await import("../../admin/src/app/api/webhooks/whatsapp/route");

    const goodGet = await GET(
      new NextRequest(
        "http://localhost:3001/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=my_verify_token&hub.challenge=CHALLENGE_OK"
      )
    );
    expect(goodGet.status).toBe(200);
    expect(await goodGet.text()).toBe("CHALLENGE_OK");

    const badGet = await GET(
      new NextRequest(
        "http://localhost:3001/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=X"
      )
    );
    expect(badGet.status).toBe(403);

    const payloadStr = JSON.stringify({ entry: [] });
    const sig = `sha256=${crypto
      .createHmac("sha256", "my_app_secret")
      .update(payloadStr)
      .digest("hex")}`;

    const badPost = await POST(
      new NextRequest("http://localhost:3001/api/webhooks/whatsapp", {
        method: "POST",
        headers: { "x-hub-signature-256": "sha256=deadbeef" },
        body: payloadStr,
      })
    );
    expect(badPost.status).toBe(401);

    const goodPost = await POST(
      new NextRequest("http://localhost:3001/api/webhooks/whatsapp", {
        method: "POST",
        headers: { "x-hub-signature-256": sig },
        body: payloadStr,
      })
    );
    expect(goodPost.status).toBe(200);
    expect(await goodPost.json()).toMatchObject({ received: true, processedEvents: 1 });
  });

  it("admin search routes enforce RBAC auth and support overview, reindex, synonyms & debug queries", async () => {
    class MockUnauthorized extends Error {}
    const requireSession = vi.fn().mockImplementation(async (hdrs: Headers) => {
      if (hdrs.get("x-test-auth") !== "ok") {
        throw new MockUnauthorized("Unauthorized");
      }
      return { id: "admin_1", email: "admin@yashibridal.in", name: "Admin", role: "SUPER_ADMIN" };
    });

    vi.doMock("@repo/auth", () => ({
      UnauthorizedError: MockUnauthorized,
      ForbiddenError: class extends Error {},
      getAdminSession: vi.fn(),
      requireAdminSession: requireSession,
    }));

    const overviewMock = vi.fn().mockResolvedValue({
      engineState: { activeEngine: "postgres_fallback", dbActiveProductCount: 100 },
      analytics: { totalSearches: 5, zeroResultCount: 0 },
      recentJobs: [],
    });
    const rebuildMock = vi.fn().mockResolvedValue({ engine: "postgres_fallback", indexedCount: 100 });
    const debugMock = vi.fn().mockResolvedValue({
      query: "emerald",
      engine: "postgres_fallback",
      latencyMs: 9,
      totalHits: 1,
      hits: [],
    });

    vi.doMock("@repo/services", () => ({
      getAdminSearchOverview: overviewMock,
      listSearchColorDefinitions: vi.fn().mockResolvedValue([]),
      listSearchSynonymRules: vi.fn().mockResolvedValue([]),
      rebuildAllSearchIndices: rebuildMock,
      retryFailedSearchSyncJobs: vi.fn(),
      debugSearchRelevance: debugMock,
    }));

    const { GET: getOverview } = await import("../../admin/src/app/api/search/overview/route");
    const unauth = await getOverview(new NextRequest("http://localhost:3001/api/search/overview"));
    expect(unauth.status).toBe(401);

    const authHeaders = { "x-test-auth": "ok" };
    const okOverview = await getOverview(
      new NextRequest("http://localhost:3001/api/search/overview", { headers: authHeaders })
    );
    expect(okOverview.status).toBe(200);
    expect((await okOverview.json()).overview.engineState.dbActiveProductCount).toBe(100);

    const { POST: postReindex } = await import("../../admin/src/app/api/search/reindex/route");
    const reindexRes = await postReindex(
      new NextRequest("http://localhost:3001/api/search/reindex", {
        method: "POST",
        headers: { ...authHeaders, "content-type": "application/json" },
        body: JSON.stringify({ action: "rebuild" }),
      })
    );
    expect(reindexRes.status).toBe(200);
    expect(rebuildMock).toHaveBeenCalledTimes(1);

    const { GET: getDebug } = await import("../../admin/src/app/api/search/debug/route");
    const debugRes = await getDebug(
      new NextRequest("http://localhost:3001/api/search/debug?q=emerald", { headers: authHeaders })
    );
    expect(debugRes.status).toBe(200);
    expect(debugMock).toHaveBeenCalledWith("emerald");
  });

  it("grants ADMIN access to Catalogue & Marketing APIs while denying Storefront & Super Admin APIs with 403", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const actualAuth = await vi.importActual<typeof import("@repo/auth")>("@repo/auth");
    const requireSession = vi.fn().mockImplementation(
      async (hdrs: Headers, allowedRoles?: string[]) => {
        const role = (hdrs.get("x-test-role") || "ADMIN") as import("@repo/types").AdminRole;
        if (
          allowedRoles &&
          !actualAuth.hasAdminPermission(role, allowedRoles as import("@repo/types").AdminRole[])
        ) {
          throw new actualAuth.ForbiddenError("Insufficient permissions");
        }
        return { id: "admin_staff", email: "staff@yashi.in", name: "Staff Admin", role };
      }
    );

    vi.doMock("@repo/auth", () => ({
      ...actualAuth,
      requireAdminSession: requireSession,
    }));

    vi.doMock("@repo/services", () => ({
      getAdminSearchOverview: vi.fn().mockResolvedValue({}),
      listSearchColorDefinitions: vi.fn().mockResolvedValue([]),
      listSearchSynonymRules: vi.fn().mockResolvedValue([]),
      rebuildAllSearchIndices: vi.fn().mockResolvedValue({}),
      retryFailedSearchSyncJobs: vi.fn(),
      debugSearchRelevance: vi.fn(),
    }));

    const { withAdminApiAuth } = await import("../../admin/src/lib/admin-auth");
    const adminHeaders = new Headers({ "x-test-role": "ADMIN" });
    const superHeaders = new Headers({ "x-test-role": "SUPER_ADMIN" });

    // 1. Runtime check of withAdminApiAuth enforcement for ADMIN vs SUPER_ADMIN
    const allowedRes = await withAdminApiAuth(
      adminHeaders,
      ["ADMIN", "CATALOG_MANAGER"],
      async () => Response.json({ ok: true })
    );
    expect(allowedRes.status).toBe(200);

    const deniedStorefrontRes = await withAdminApiAuth(
      adminHeaders,
      ["SUPER_ADMIN", "CATALOG_MANAGER"],
      async () => Response.json({ ok: true })
    );
    expect(deniedStorefrontRes.status).toBe(403);

    const deniedSuperRes = await withAdminApiAuth(
      adminHeaders,
      ["SUPER_ADMIN"],
      async () => Response.json({ ok: true })
    );
    expect(deniedSuperRes.status).toBe(403);

    const superAllowedRes = await withAdminApiAuth(
      superHeaders,
      ["CATALOG_MANAGER"],
      async () => Response.json({ ok: true })
    );
    expect(superAllowedRes.status).toBe(200);

    // 2. Runtime execution of search routes (relative @repo imports)
    const { GET: getColors } = await import("../../admin/src/app/api/search/colors/route");
    expect(
      (await getColors(new NextRequest("http://localhost:3001/api/search/colors", { headers: adminHeaders }))).status
    ).toBe(200);

    const { GET: getSynonyms } = await import("../../admin/src/app/api/search/synonyms/route");
    expect(
      (await getSynonyms(new NextRequest("http://localhost:3001/api/search/synonyms", { headers: adminHeaders }))).status
    ).toBe(403);

    const { GET: getOverview } = await import("../../admin/src/app/api/search/overview/route");
    expect(
      (await getOverview(new NextRequest("http://localhost:3001/api/search/overview", { headers: adminHeaders }))).status
    ).toBe(403);

    const { POST: postReindex } = await import("../../admin/src/app/api/search/reindex/route");
    expect(
      (
        await postReindex(
          new NextRequest("http://localhost:3001/api/search/reindex", {
            method: "POST",
            headers: { "x-test-role": "ADMIN", "content-type": "application/json" },
            body: JSON.stringify({ action: "rebuild" }),
          })
        )
      ).status
    ).toBe(403);

    // 3. Exhaustive guard check across Storefront, Super Admin, Catalogue & Marketing route files
    const readAdminFile = (relPath: string) =>
      fs.readFileSync(path.resolve(process.cwd(), "admin/src", relPath), "utf8");

    const blockedForAdminFiles = [
      "app/(dashboard)/appearance/page.tsx",
      "app/(dashboard)/seo/page.tsx",
      "app/(dashboard)/search/page.tsx",
      "app/(dashboard)/settings/page.tsx",
      "app/(dashboard)/users/page.tsx",
      "app/(dashboard)/infrastructure/page.tsx",
      "app/(dashboard)/audit-logs/page.tsx",
      "app/api/seo/route.ts",
      "app/api/settings/route.ts",
      "app/api/settings/revalidate/route.ts",
      "app/api/users/route.ts",
      "app/api/users/[id]/route.ts",
      "app/api/infrastructure/route.ts",
      "app/api/audit-logs/route.ts",
    ];
    for (const file of blockedForAdminFiles) {
      const content = readAdminFile(file);
      expect(content).not.toMatch(/(requireDashboardUser\(|withAdminApiAuth\([^,]+,)\s*\[[^\]]*["']ADMIN["']/);
      expect(content).not.toMatch(/(requireDashboardUser\(\s*\)|withAdminApiAuth\([^,]+,\s*undefined)/);
    }

    const allowedForAdminFiles = [
      "app/(dashboard)/analytics/page.tsx",
      "app/(dashboard)/products/page.tsx",
      "app/(dashboard)/categories/page.tsx",
      "app/(dashboard)/collections/page.tsx",
      "app/(dashboard)/media/page.tsx",
      "app/(dashboard)/colors/page.tsx",
      "app/(dashboard)/contacts/page.tsx",
      "app/(dashboard)/campaigns/page.tsx",
      "app/(dashboard)/campaigns/create/page.tsx",
      "app/api/products/route.ts",
      "app/api/upload-signature/route.ts",
      "app/api/contacts/route.ts",
      "app/api/campaigns/route.ts",
      "app/api/templates/route.ts",
    ];
    for (const file of allowedForAdminFiles) {
      const content = readAdminFile(file);
      expect(content).toMatch(/(requireDashboardUser\(|withAdminApiAuth\([^,]+,)\s*\[[^\]]*["']ADMIN["']/);
    }
  });
});
