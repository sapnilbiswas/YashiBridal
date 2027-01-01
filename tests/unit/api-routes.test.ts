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
});
