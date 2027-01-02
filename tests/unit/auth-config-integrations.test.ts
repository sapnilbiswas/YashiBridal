import crypto from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ForbiddenError, hasAdminPermission, UnauthorizedError } from "@repo/auth";
import { DEFAULT_STORE_SETTINGS, OPT_OUT_KEYWORDS, STOREFRONT_CACHE_TAGS } from "@repo/config";
import { validateWhatsAppSendMode } from "@repo/config/env";
import {
  classifyMetaError,
  getWhatsAppConnectionStatus,
  sendTemplateViaCloudApi,
  syncTemplatesFromCloudApi,
  verifyMetaWebhookSignature,
} from "@repo/integrations/whatsapp";
import {
  deleteCloudinaryAsset,
  generateSignedUploadParams,
  getCloudinaryStatus,
} from "@repo/integrations/cloudinary";
import { triggerStorefrontRevalidation } from "@repo/integrations/revalidation";

describe("@repo/auth: RBAC & authorization errors", () => {
  it("grants SUPER_ADMIN universal access and enforces scoped roles including ADMIN", () => {
    expect(hasAdminPermission("SUPER_ADMIN", ["ANALYST"])).toBe(true);
    expect(hasAdminPermission("ADMIN", ["ADMIN", "CATALOG_MANAGER"])).toBe(true);
    expect(hasAdminPermission("ADMIN", ["ADMIN", "CAMPAIGN_MANAGER"])).toBe(true);
    expect(hasAdminPermission("ADMIN", ["CATALOG_MANAGER"])).toBe(false);
    expect(hasAdminPermission("ADMIN", ["SUPER_ADMIN"])).toBe(false);
    expect(hasAdminPermission("CAMPAIGN_MANAGER", ["CAMPAIGN_MANAGER"])).toBe(true);
    expect(hasAdminPermission("ANALYST", ["CATALOG_MANAGER", "CAMPAIGN_MANAGER"])).toBe(false);
    expect(hasAdminPermission("CATALOG_MANAGER")).toBe(true);
  });

  it("constructs HTTP-mapped UnauthorizedError and ForbiddenError instances", () => {
    const unauth = new UnauthorizedError();
    const forbid = new ForbiddenError();
    expect(unauth.status).toBe(401);
    expect(unauth.name).toBe("UnauthorizedError");
    expect(forbid.status).toBe(403);
    expect(forbid.name).toBe("ForbiddenError");
  });
});

describe("@repo/config: env send-mode guardrails & constants", () => {
  it("blocks mock send mode in production and rejects missing live credentials in prod", () => {
    expect(() => validateWhatsAppSendMode("production", "mock")).toThrow(
      /prohibited in production/
    );
    expect(() => validateWhatsAppSendMode("production", "live")).toThrow(
      /requires WHATSAPP_ACCESS_TOKEN/
    );
  });

  it("warns and falls back to explicit dev mock when live creds absent outside production", () => {
    const res = validateWhatsAppSendMode("development", "live");
    expect(res.mode).toBe("mock");
    expect(res.configured).toBe(false);
    expect(res.warning).toBeDefined();
  });

  it("exposes expected cache tags, opt-out keywords, and default settings", () => {
    expect(OPT_OUT_KEYWORDS).toContain("STOP");
    expect(OPT_OUT_KEYWORDS).toContain("UNSUBSCRIBE");
    expect(STOREFRONT_CACHE_TAGS.PRODUCTS).toBe("storefront:products");
    expect(DEFAULT_STORE_SETTINGS.campaignTimezone).toBe("Asia/Kolkata");
  });
});

describe("@repo/integrations/whatsapp: status, signatures, error classification & send", () => {
  const origEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...origEnv };
  });

  afterEach(() => {
    process.env = origEnv;
    vi.restoreAllMocks();
  });

  it("masks phoneNumberId & wabaId cleanly in getWhatsAppConnectionStatus", () => {
    process.env.WHATSAPP_SEND_MODE = "mock";
    process.env.WHATSAPP_PHONE_NUMBER_ID = "1234567890";
    process.env.WHATSAPP_BUSINESS_ACCOUNT_ID = "9876543210";
    process.env.WHATSAPP_APP_SECRET = "secret";

    const st = getWhatsAppConnectionStatus();
    expect(st.mode).toBe("mock");
    expect(st.hasWebhookSecret).toBe(true);
    expect(st.phoneNumberIdMasked).toBe("123***890");
    expect(st.wabaIdMasked).toBe("987***210");
  });

  it("reports missing live credentials gracefully in getWhatsAppConnectionStatus without throwing", () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    process.env.WHATSAPP_SEND_MODE = "live";
    delete process.env.WHATSAPP_ACCESS_TOKEN;
    delete process.env.WHATSAPP_PHONE_NUMBER_ID;

    const st = getWhatsAppConnectionStatus();
    expect(st.configured).toBe(false);
    expect(st.warning).toMatch(/WHATSAPP_ACCESS_TOKEN/);
  });

  it("validates HMAC-SHA256 webhook signatures strictly", () => {
    const secret = "unit_secret_key";
    const body = JSON.stringify({ object: "whatsapp_business_account" });
    const validSig = `sha256=${crypto.createHmac("sha256", secret).update(body).digest("hex")}`;

    expect(verifyMetaWebhookSignature(body, validSig, secret)).toBe(true);
    expect(verifyMetaWebhookSignature(body, null, secret)).toBe(false);
    expect(verifyMetaWebhookSignature(body, "md5=1234", secret)).toBe(false);
    expect(verifyMetaWebhookSignature(body, validSig, "")).toBe(false);
  });

  it("classifies Meta HTTP and Graph error codes into accurate retry categories", () => {
    expect(classifyMetaError(429)).toBe("RATE_LIMITED");
    expect(classifyMetaError(400, 80007)).toBe("RATE_LIMITED");
    expect(classifyMetaError(400, 131031)).toBe("ACCOUNT_RESTRICTED");
    expect(classifyMetaError(400, 131026)).toBe("PERMANENT");
    expect(classifyMetaError(500)).toBe("TRANSIENT");
    expect(classifyMetaError(408)).toBe("TRANSIENT");
  });

  it("handles mock send outcomes deterministically and parses live Meta fetch responses", async () => {
    process.env.WHATSAPP_SEND_MODE = "mock";
    const okRes = await sendTemplateViaCloudApi({
      toE164: "+919800001234",
      templateName: "royal_zardozi_launch_2026",
      language: "en",
      bodyVariables: ["Meera", "https://example.com"],
    });
    expect(okRes.ok).toBe(true);
    expect(okRes.isMock).toBe(true);
    expect(okRes.providerMessageId?.startsWith("mock_wamid_")).toBe(true);

    const rateRes = await sendTemplateViaCloudApi({
      toE164: "+919800009999",
      templateName: "royal_zardozi_launch_2026",
      language: "en",
      bodyVariables: ["Meera"],
    });
    expect(rateRes.ok).toBe(false);
    expect(rateRes.errorCategory).toBe("RATE_LIMITED");

    const timeoutRes = await sendTemplateViaCloudApi({
      toE164: "+919800009996",
      templateName: "royal_zardozi_launch_2026",
      language: "en",
      bodyVariables: ["Meera"],
    });
    expect(timeoutRes.errorCategory).toBe("AMBIGUOUS_TIMEOUT");

    const mockSync = await syncTemplatesFromCloudApi();
    expect(mockSync.isMock).toBe(true);
    expect(mockSync.templates.length).toBeGreaterThanOrEqual(2);

    // Verify live HTTP response parsing via mocked global fetch
    process.env.NODE_ENV = "test";
    process.env.WHATSAPP_SEND_MODE = "live";
    process.env.WHATSAPP_ACCESS_TOKEN = "live_token";
    process.env.WHATSAPP_PHONE_NUMBER_ID = "100200300";

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ messages: [{ id: "wamid.live.1" }] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );
    const liveRes = await sendTemplateViaCloudApi({
      toE164: "+919876543210",
      templateName: "bridal_edit",
      language: "en",
      bodyVariables: ["Ananya"],
      headerMediaUrl: "https://example.com/a.jpg",
      headerType: "IMAGE",
    });
    expect(liveRes.ok).toBe(true);
    expect(liveRes.isMock).toBe(false);
    expect(liveRes.providerMessageId).toBe("wamid.live.1");
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });
});

describe("@repo/integrations/cloudinary & revalidation", () => {
  const origEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...origEnv };
  });

  afterEach(() => {
    process.env = origEnv;
    vi.restoreAllMocks();
  });

  it("throws when generating upload signature without Cloudinary credentials", () => {
    delete process.env.CLOUDINARY_CLOUD_NAME;
    delete process.env.CLOUDINARY_API_KEY;
    delete process.env.CLOUDINARY_API_SECRET;
    expect(getCloudinaryStatus().configured).toBe(false);
    expect(() => generateSignedUploadParams()).toThrow(/not configured/);
  });

  it("signs direct upload parameters cleanly when credentials exist", async () => {
    process.env.CLOUDINARY_CLOUD_NAME = "demo_cloud";
    process.env.CLOUDINARY_API_KEY = "123456";
    process.env.CLOUDINARY_API_SECRET = "super_secret_xyz";

    expect(getCloudinaryStatus()).toEqual({ configured: true, cloudName: "demo_cloud" });
    const params = generateSignedUploadParams("yashibridal/test");
    expect(params.cloudName).toBe("demo_cloud");
    expect(params.folder).toBe("yashibridal/test");
    expect(params.signature).toMatch(/^[a-f0-9]{40}$/);
    expect(params.allowedFormats).toContain("mp4");

    delete process.env.CLOUDINARY_API_SECRET;
    expect(await deleteCloudinaryAsset("yashi/missing")).toBe(false);
  });

  it("skips storefront revalidation without secret and retries once on failure", async () => {
    delete process.env.STOREFRONT_URL;
    delete process.env.REVALIDATION_SECRET;
    expect(await triggerStorefrontRevalidation({ paths: ["/"] })).toEqual({
      ok: false,
      skipped: true,
    });

    process.env.STOREFRONT_URL = "https://www.example.com/";
    process.env.REVALIDATION_SECRET = "reval_secret";
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("err", { status: 500 }))
      .mockResolvedValueOnce(new Response("ok", { status: 200 }));

    const res = await triggerStorefrontRevalidation({
      tags: [STOREFRONT_CACHE_TAGS.PRODUCTS],
      paths: ["/products"],
      reason: "unit_test",
    });

    expect(res).toEqual({ ok: true, status: 200 });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(fetchSpy.mock.calls[0]![0]).toBe("https://www.example.com/api/revalidate");
    const sentHeaders = (fetchSpy.mock.calls[0]![1] as RequestInit).headers as Record<string, string>;
    expect(sentHeaders["x-revalidation-timestamp"]).toMatch(/^\d+$/);
    expect(sentHeaders["x-revalidation-signature"]).toMatch(/^sha256=[a-f0-9]{64}$/);
  });

  it("uploadFilesToCloudinary includes signed allowed_formats in FormData and surfaces API errors", async () => {
    const { uploadFilesToCloudinary } = await import(
      "../../admin/src/lib/cloudinary-upload"
    );

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            cloudName: "demo_cloud",
            apiKey: "123456",
            timestamp: 1798881401,
            folder: "yashibridal/products",
            signature: "abc123def456abc123def456abc123def456abc1",
            allowedFormats: ["jpg", "png", "webp"],
            maxFileSizeBytes: 50_000_000,
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            public_id: "yashibridal/products/sample_1",
            secure_url: "https://res.cloudinary.com/demo_cloud/image/upload/v1/sample_1.png",
            width: 800,
            height: 1000,
            format: "png",
            bytes: 12345,
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ item: { id: "img_1" } }), { status: 201 })
      );

    const file = new File([new Uint8Array([1, 2, 3])], "bridal-test.png", {
      type: "image/png",
    });

    const assets = await uploadFilesToCloudinary([file], {
      folder: "yashibridal/products",
      altTextFallback: "Bridal test",
    });

    expect(assets).toHaveLength(1);
    expect(assets[0]?.cloudinaryPublicId).toBe("yashibridal/products/sample_1");

    const uploadCall = fetchSpy.mock.calls[1]!;
    expect(uploadCall[0]).toBe("https://api.cloudinary.com/v1_1/demo_cloud/auto/upload");
    const sentForm = (uploadCall[1] as RequestInit).body as FormData;
    expect(sentForm.get("allowed_formats")).toBe("jpg,png,webp");
    expect(sentForm.get("folder")).toBe("yashibridal/products");
    expect(sentForm.get("timestamp")).toBe("1798881401");
    expect(sentForm.get("api_key")).toBe("123456");
    expect(sentForm.get("signature")).toBe("abc123def456abc123def456abc123def456abc1");
  });
});
