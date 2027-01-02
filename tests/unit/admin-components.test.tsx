// @vitest-environment jsdom
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const routerPushMock = vi.fn();
const routerRefreshMock = vi.fn();
import { AppearanceForm } from "../../admin/src/components/forms/AppearanceForm";
import { SettingsForm } from "../../admin/src/components/forms/SettingsForm";
import { CategoriesManager } from "../../admin/src/components/products/CategoriesManager";
import { CollectionsManager } from "../../admin/src/components/products/CollectionsManager";
import { ProductEditor } from "../../admin/src/components/products/ProductEditor";
import { UsersManager } from "../../admin/src/components/settings/UsersManager";
import { SeoManager } from "../../admin/src/components/search/SeoManager";
import { CommandPalette } from "../../admin/src/components/layout/CommandPalette";
import { ToastProvider } from "../../admin/src/components/ui/Toast";
import {
  clearUploadSignatureCache,
  uploadFilesToCloudinary,
} from "../../admin/src/lib/cloudinary-upload";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: routerPushMock, refresh: routerRefreshMock }),
}));

describe("Admin AppearanceForm & SettingsForm controls", () => {
  it("supports reordering sections, toggling visibility, editing promotional banner, and publishing", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({}),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <AppearanceForm
        initialSettings={{
          brandName: "Yashi Bridal",
          brandTagline: "Handcrafted Couture",
          logoUrl: "/images/logo.png",
          faviconUrl: "",
          primaryColor: "#2C1810",
          accentColor: "#A67C52",
          announcementBarText: "New 2026 Collection",
          announcementBarEnabled: true,
          heroHeadline: "Heirloom Craftsmanship",
          heroDescription: "Handcrafted couture",
          heroImageUrl: "/images/hero.jpg",
          heroModelUrl: "",
          heroCtaLabel: "Explore",
          heroSecondaryCtaLabel: "Enquire",
          aboutContent: "Crafted in India.",
          promotionalBanner: { enabled: false, title: "Promo Title" },
        }}
        initialSections={[
          {
            id: "sec_1",
            sectionType: "HERO",
            title: "Hero",
            subtitle: "",
            isVisible: true,
            displayOrder: 1,
            config: {},
          },
          {
            id: "sec_2",
            sectionType: "SHOP_BY_CATEGORY",
            title: "Explore by Category",
            subtitle: "",
            isVisible: true,
            displayOrder: 2,
            config: {},
          },
        ]}
        productOptions={[{ id: "p1", name: "Crimson Lehenga", slug: "crimson-lehenga" }]}
        collectionOptions={[{ id: "c1", name: "Royal Zardozi", slug: "royal-zardozi" }]}
        mediaOptions={[]}
        storefrontUrl="https://yashibridal-client-57987t.amplify.app"
      />
    );

    // Move section 2 up
    fireEvent.click(screen.getByRole("button", { name: "Move Explore by Category up" }));
    // Toggle visibility of Hero
    fireEvent.click(screen.getByRole("button", { name: "Toggle 1. Cinematic Hero visibility" }));
    // Expand Options on Explore by Category
    const optionButtons = screen.getAllByRole("button", { name: /Options/i });
    fireEvent.click(optionButtons[0]!);
    expect(screen.getByPlaceholderText("e.g. Atelier Signatures")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Publish Appearance/i }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/settings", expect.any(Object)));
    const [, reqInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    const parsed = JSON.parse(String(reqInit.body)) as {
      sections: Array<{ id: string; displayOrder: number; isVisible: boolean; config: { customOrdered?: boolean } }>;
    };
    expect(parsed.sections[0]?.id).toBe("sec_2");
    expect(parsed.sections[0]?.displayOrder).toBe(1);
    expect(parsed.sections[1]?.isVisible).toBe(false);
    expect(parsed.sections[0]?.config?.customOrdered).toBe(true);

    vi.unstubAllGlobals();
  });

  it("submits social links, privacy notice, daily budget, and manual cache purge from SettingsForm", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ revalidated: true, skipped: false }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <SettingsForm
        initialSettings={{
          whatsappEnquiryNumber: "+919907004089",
          businessPhone: "+919907004089",
          businessEmail: "atelier@yashibridal.example.com",
          businessAddress: "Jaipur",
          businessHours: "11 AM - 8 PM",
          socialLinks: { instagram: "https://instagram.com/yashi" },
          defaultEnquiryTemplate: "Hello!",
          privacyNoticeContent: "Privacy terms",
          campaignTimezone: "Asia/Kolkata",
          campaignConcurrency: 5,
          campaignDailyBudgetPaise: 1500000,
          campaignMaxBudgetPaise: 1500000,
          campaignMaxRecipients: 25000,
          analyticsRetentionDays: 180,
          messageRetentionDays: 365,
          subscriptionEnabled: true,
        }}
        integrationsStatus={{
          whatsappMode: "mock",
          whatsappConfigured: false,
          graphApiVersion: "v24.0",
          cloudinaryConfigured: true,
        }}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Purge Storefront Cache/i }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith("/api/settings/revalidate", { method: "POST" })
    );

    fireEvent.click(screen.getByRole("button", { name: /Save Settings/i }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith("/api/settings", expect.any(Object))
    );

    vi.unstubAllGlobals();
  });

  it("opens Category edit modal with imageUrl & SEO fields and patches /api/categories/[id]", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ items: [] }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <CategoriesManager
        initialItems={[
          {
            id: "cat_1",
            name: "Bridal Lehengas",
            slug: "bridal-lehengas",
            description: "Handcrafted silhouettes",
            imageUrl: "/images/hero.jpg",
            displayOrder: 1,
            isActive: true,
            _count: { products: 10 },
          },
        ]}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByRole("dialog", { name: "Edit Category" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Save Category/i }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith("/api/categories/cat_1", expect.objectContaining({ method: "PATCH" }))
    );

    vi.unstubAllGlobals();
  });

  it("supports Collection product assignment picker and PATCH update", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ items: [] }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <CollectionsManager
        initialItems={[
          {
            id: "col_1",
            name: "Royal Zardozi 2026",
            slug: "royal-zardozi-2026",
            description: "Signature edit",
            imageUrl: "/images/col.jpg",
            displayOrder: 1,
            isFeatured: true,
            isActive: true,
            _count: { products: 1 },
            products: [{ productId: "p1" }],
          },
        ]}
        productOptions={[
          { id: "p1", name: "Crimson Lehenga", slug: "crimson-lehenga" },
          { id: "p2", name: "Emerald Saree", slug: "emerald-saree" },
        ]}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.click(screen.getByText("Emerald Saree"));
    fireEvent.click(screen.getByRole("button", { name: /Save Collection/i }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith("/api/collections/col_1", expect.objectContaining({ method: "PATCH" }))
    );
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(String(init.body)) as { productIds: string[] };
    expect(body.productIds).toEqual(["p1", "p2"]);

    vi.unstubAllGlobals();
  });

  it("renders UsersManager role controls, SeoManager live snippet preview, and CommandPalette search", () => {
    render(
      <UsersManager
        currentUserId="u1"
        initialUsers={[
          {
            id: "u1",
            name: "Owner",
            email: "admin@yashi.in",
            role: "SUPER_ADMIN",
            isActive: true,
            createdAt: "2026-12-31T00:00:00.000Z",
          },
          {
            id: "u2",
            name: "Merchandiser",
            email: "catalog@yashi.in",
            role: "CATALOG_MANAGER",
            isActive: true,
            createdAt: "2026-12-31T00:00:00.000Z",
          },
        ]}
      />
    );
    expect(screen.getAllByText("admin@yashi.in").length).toBeGreaterThan(0);
    expect(screen.getByLabelText("Role for catalog@yashi.in")).toBeTruthy();

    render(
      <SeoManager
        initialProducts={[
          {
            id: "p1",
            kind: "product",
            name: "Crimson Bridal Lehenga",
            slug: "crimson-bridal-lehenga",
            fallbackDescription: "Pure velvet lehenga",
            seoTitle: "Crimson Lehenga | Yashi Bridal",
            seoDescription: "Handcrafted zardozi lehenga",
            imageUrl: null,
          },
        ]}
        initialCategories={[]}
        initialCollections={[]}
        storefrontUrl="https://yashibridal-client-57987t.amplify.app"
      />
    );
    expect(screen.getByText("Google Search Snippet Preview")).toBeTruthy();
    expect(screen.getAllByText("Crimson Lehenga | Yashi Bridal").length).toBeGreaterThan(0);

    render(
      <CommandPalette
        open
        onClose={vi.fn()}
        navEntries={[{ href: "/products", label: "Products", group: "Catalogue" }]}
      />
    );
    expect(screen.getByLabelText("Search command palette")).toBeTruthy();
    expect(screen.getByText("Create New Product")).toBeTruthy();
  });

  it("ProductEditor closes back to /products after creating or updating a product", async () => {
    routerPushMock.mockClear();
    routerRefreshMock.mockClear();

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ item: { id: "prod_new_1" } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    // 1. Create product -> navigates to /products
    const { unmount } = render(
      <ToastProvider>
        <ProductEditor
          categories={[{ id: "cat_1", name: "Bridal Lehengas" }]}
          collections={[]}
          storefrontUrl="http://localhost:3000"
        />
      </ToastProvider>
    );

    fireEvent.change(screen.getByPlaceholderText("Maharani Crimson Zardozi Lehenga"), {
      target: { value: "Noor Ivory Zardozi Lehenga" },
    });
    fireEvent.change(
      screen.getByPlaceholderText("Concise one-line couture summary for cards and social shares"),
      { target: { value: "Hand-embroidered bridal couture lehenga" } }
    );
    const textareas = document.querySelectorAll("textarea");
    fireEvent.change(textareas[0]!, {
      target: { value: "Full editorial description with zari work and bespoke silhouette." },
    });
    fireEvent.change(screen.getByPlaceholderText("145000"), {
      target: { value: "125000" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Publish Piece/i }));

    await waitFor(() => expect(routerPushMock).toHaveBeenCalledWith("/products"));
    expect(routerRefreshMock).toHaveBeenCalled();
    unmount();

    // 2. Update existing product -> also navigates back cleanly to /products
    routerPushMock.mockClear();
    routerRefreshMock.mockClear();
    render(
      <ToastProvider>
        <ProductEditor
          initialProduct={{
            id: "prod_existing",
            name: "Existing Lehenga",
            slug: "existing-lehenga",
            shortDescription: "Short couture note",
            fullDescription: "Full couture editorial description for existing product.",
            basePricePaise: 14500000,
            originalPricePaise: null,
            categoryId: "cat_1",
            collectionIds: [],
            attributes: {},
            isActive: true,
            isFeatured: false,
            isNewArrival: false,
            primaryColorFamily: "Crimson",
            primaryShade: null,
            primaryColorHex: null,
            secondaryShade: null,
            secondaryColorHex: null,
            metallicAccent: null,
            isDualTone: false,
            isMulticolour: false,
            paletteTone: null,
            fabrics: [],
            embroideryTechniques: [],
            occasions: [],
            styles: [],
            motifs: [],
            embellishmentLevel: null,
            silhouette: null,
            neckline: null,
            sleeveStyle: null,
            borderStyle: null,
            customizationAvailable: true,
            seoTitle: null,
            seoDescription: null,
            modelUrl: "",
            variants: [],
            images: [],
          }}
          categories={[{ id: "cat_1", name: "Bridal Lehengas" }]}
          collections={[]}
          storefrontUrl="http://localhost:3000"
        />
      </ToastProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: /Save & Publish/i }));
    await waitFor(() => expect(routerPushMock).toHaveBeenCalledWith("/products"));
    expect(routerRefreshMock).toHaveBeenCalled();

    vi.unstubAllGlobals();
  });

  it("uploadFilesToCloudinary caches folder signatures, caps concurrency at 3, preserves input order out-of-order, and settles on failure", async () => {
    clearUploadSignatureCache();
    let signatureCalls = 0;
    let activeUploads = 0;
    let maxConcurrentUploads = 0;

    const delaysByName: Record<string, number> = {
      "first.jpg": 35,
      "second.jpg": 5,
      "third.jpg": 20,
      "fourth.jpg": 1,
    };

    const fetchMock = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      if (url === "/api/upload-signature") {
        signatureCalls += 1;
        return {
          ok: true,
          json: async () => ({
            cloudName: "kjhesefs",
            apiKey: "key_1",
            timestamp: 1700000000,
            folder: "yashibridal/products",
            signature: "sig_1",
            allowedFormats: ["jpg", "webp"],
            maxFileSizeBytes: 50 * 1024 * 1024,
          }),
        };
      }
      if (String(url).includes("api.cloudinary.com")) {
        const fd = init?.body as FormData;
        const uploadedFile = fd.get("file") as File;
        const fname = uploadedFile.name;
        if (fname === "bad.jpg") {
          return {
            ok: false,
            status: 400,
            json: async () => ({ error: { message: "Oversized or invalid image" } }),
          };
        }
        activeUploads += 1;
        maxConcurrentUploads = Math.max(maxConcurrentUploads, activeUploads);
        await new Promise((r) => setTimeout(r, delaysByName[fname] ?? 5));
        activeUploads -= 1;
        return {
          ok: true,
          json: async () => ({
            public_id: `yashibridal/products/${fname}`,
            secure_url: `https://res.cloudinary.com/kjhesefs/image/upload/v1/${fname}`,
            width: 1200,
            height: 1500,
            format: "jpg",
            bytes: 120000,
          }),
        };
      }
      return { ok: true, json: async () => ({ id: "m_1" }) };
    });
    vi.stubGlobal("fetch", fetchMock);

    const files = [
      new File(["a"], "first.jpg", { type: "image/jpeg" }),
      new File(["b"], "second.jpg", { type: "image/jpeg" }),
      new File(["c"], "third.jpg", { type: "image/jpeg" }),
      new File(["d"], "fourth.jpg", { type: "image/jpeg" }),
    ];
    const progressEvents: number[] = [];

    const firstBatch = await uploadFilesToCloudinary(files, {
      folder: "yashibridal/products",
      onProgress: (p) => progressEvents.push(p.completed),
    });

    expect(firstBatch.map((a) => a.cloudinaryPublicId)).toEqual([
      "yashibridal/products/first.jpg",
      "yashibridal/products/second.jpg",
      "yashibridal/products/third.jpg",
      "yashibridal/products/fourth.jpg",
    ]);
    expect(maxConcurrentUploads).toBeLessThanOrEqual(3);
    expect(maxConcurrentUploads).toBeGreaterThanOrEqual(2);
    expect(progressEvents[progressEvents.length - 1]).toBe(4);
    expect(signatureCalls).toBe(1);

    // Second upload reuses cached folder signature (zero extra signature round-trip)
    await uploadFilesToCloudinary([files[0]!], { folder: "yashibridal/products" });
    expect(signatureCalls).toBe(1);

    // Failed upload stops queueing remaining items and settles before rejecting
    const postErrorProgress: number[] = [];
    let progressAfterThrow = false;
    await expect(
      uploadFilesToCloudinary(
        [
          new File(["x"], "bad.jpg", { type: "image/jpeg" }),
          new File(["1"], "first.jpg", { type: "image/jpeg" }),
          new File(["2"], "second.jpg", { type: "image/jpeg" }),
          new File(["3"], "third.jpg", { type: "image/jpeg" }),
          new File(["4"], "fourth.jpg", { type: "image/jpeg" }),
        ],
        {
          folder: "yashibridal/products",
          onProgress: (p) => {
            postErrorProgress.push(p.completed);
          },
        }
      )
    ).rejects.toThrow(/Oversized or invalid image/);

    const countAtReject = postErrorProgress.length;
    await new Promise((r) => setTimeout(r, 50));
    if (postErrorProgress.length !== countAtReject) {
      progressAfterThrow = true;
    }
    expect(progressAfterThrow).toBe(false);

    clearUploadSignatureCache();
    vi.unstubAllGlobals();
  });
});
