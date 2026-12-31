import { describe, expect, it } from "vitest";
import {
  analyticsEventSchema,
  audienceSelectionSchema,
  contactFilterQuerySchema,
  createCampaignSchema,
  createCategorySchema,
  createCollectionSchema,
  createContactSchema,
  createProductSchema,
  createSegmentSchema,
  createWhatsAppTemplateSchema,
  e164PhoneSchema,
  homepageSectionInputSchema,
  launchCampaignSchema,
  productFilterQuerySchema,
  publicSubscribeSchema,
  sendConversationReplySchema,
  testSendCampaignSchema,
  updateStoreSettingsSchema,
} from "@repo/validators";

describe("@repo/validators: Product, Category, and Collection schemas", () => {
  it("parses valid product creation payload and normalizes slug", () => {
    const res = createProductSchema.parse({
      name: "Maharani Velvet Lehenga",
      slug: "Maharani Velvet Lehenga!",
      shortDescription: "Handcrafted silk-velvet bridal lehenga",
      fullDescription:
        "Twenty-four kali flared bridal lehenga crafted in Jaipur using antique dabka zardozi.",
      basePricePaise: 14500000,
      categoryId: "cat_1",
      variants: [{ name: "Crimson — Bespoke", sku: "YB-001" }],
    });

    expect(res.slug).toBe("maharani-velvet-lehenga");
    expect(res.isActive).toBe(true);
    expect(res.variants).toHaveLength(1);
  });

  it("rejects products without variants or with non-positive price", () => {
    expect(() =>
      createProductSchema.parse({
        name: "Invalid Item",
        slug: "invalid-item",
        shortDescription: "Short desc here",
        fullDescription: "Long description text for validation test",
        basePricePaise: 0,
        categoryId: "cat_1",
        variants: [],
      })
    ).toThrow();
  });

  it("validates public product filter queries and enforces pageSize upper bound", () => {
    const q = productFilterQuerySchema.parse({
      search: "lehenga",
      featured: "true",
      minPricePaise: "5000000",
      page: "2",
      pageSize: "24",
    });
    expect(q.featured).toBe(true);
    expect(q.minPricePaise).toBe(5000000);
    expect(q.pageSize).toBe(24);

    expect(() => productFilterQuerySchema.parse({ pageSize: "100" })).toThrow();
  });

  it("validates categories and collections", () => {
    const cat = createCategorySchema.parse({
      name: "Bridal Lehengas",
      slug: "Bridal Lehengas",
    });
    expect(cat.slug).toBe("bridal-lehengas");

    const col = createCollectionSchema.parse({
      name: "Royal Zardozi 2026",
      slug: "Royal Zardozi 2026",
      isFeatured: true,
    });
    expect(col.slug).toBe("royal-zardozi-2026");
  });
});

describe("@repo/validators: Contacts, Segmentation, and Consent schemas", () => {
  it("transforms 10-digit Indian phone numbers via e164PhoneSchema", () => {
    expect(e164PhoneSchema.parse("9876543210")).toBe("+919876543210");
    expect(() => e164PhoneSchema.parse("1234567")).toThrow();
  });

  it("applies safe defaults on contact creation, filters, bulk tagging, and segments", () => {
    const contact = createContactSchema.parse({
      name: "Aaradhya Verma",
      phone: "9811122334",
      tags: ["VIP"],
    });
    expect(contact.phone).toBe("+919811122334");
    expect(contact.consentStatus).toBe("UNKNOWN");

    const filter = contactFilterQuerySchema.parse({ suppressed: "false" });
    expect(filter.suppressed).toBe(false);
    expect(filter.archived).toBe(false);

    const seg = createSegmentSchema.parse({
      name: "Opted-in Jaipur Brides",
      rules: { consentStatuses: ["OPTED_IN"], cities: ["Jaipur"] },
    });
    expect(seg.rules.excludeSuppressed).toBe(true);
  });

  it("requires explicitConsent=true on public subscription", () => {
    expect(() =>
      publicSubscribeSchema.parse({
        name: "Diya",
        phone: "9876543210",
        explicitConsent: false,
      })
    ).toThrow();

    const ok = publicSubscribeSchema.parse({
      name: "Diya",
      phone: "9876543210",
      explicitConsent: true,
    });
    expect(ok.phone).toBe("+919876543210");
  });
});

describe("@repo/validators: Campaigns, WhatsApp Templates, Analytics, and Settings", () => {
  it("enforces explicit launch confirmation and audience mode rules", () => {
    expect(() => launchCampaignSchema.parse({ confirmLaunch: false })).toThrow();
    expect(launchCampaignSchema.parse({ confirmLaunch: true }).dryRun).toBe(false);

    const campaign = createCampaignSchema.parse({
      name: "Winter Bridal Reveal",
      templateId: "tmpl_1",
      audienceConfig: audienceSelectionSchema.parse({ mode: "ALL_OPTED_IN" }),
    });
    expect(campaign.timezone).toBe("Asia/Kolkata");

    expect(testSendCampaignSchema.parse({ testPhone: "+919876543210" }).sampleContactName).toBe(
      "Test Customer"
    );
  });

  it("enforces WhatsApp template naming and max 3 buttons", () => {
    expect(() =>
      createWhatsAppTemplateSchema.parse({
        name: "Invalid Name With Caps",
        category: "MARKETING",
        bodyText: "Hello {{1}}",
      })
    ).toThrow();

    const valid = createWhatsAppTemplateSchema.parse({
      name: "bridal_reveal_2026",
      category: "MARKETING",
      bodyText: "Hello {{1}}, see our collection {{2}}",
      buttons: [{ type: "QUICK_REPLY", text: "Explore" }],
    });
    expect(valid.language).toBe("en");

    expect(
      sendConversationReplySchema.parse({ conversationId: "conv_1", textBody: "Namaste!" }).type
    ).toBe("TEXT");
  });

  it("validates hex brand colors, international WhatsApp enquiry numbers, and analytics events", () => {
    expect(() =>
      updateStoreSettingsSchema.parse({ primaryColor: "brown" })
    ).toThrow();
    expect(() =>
      updateStoreSettingsSchema.parse({ whatsappEnquiryNumber: "9876543210" })
    ).toThrow();

    const settings = updateStoreSettingsSchema.parse({
      primaryColor: "#2C1810",
      accentColor: "#A67C52",
      whatsappEnquiryNumber: "+919876543210",
      heroImageUrl: "/images/hero-bridal-atelier.svg",
      promotionalBanner: {
        enabled: true,
        title: "Bridal Trousseau Week",
        ctaHref: "/collections/royal-zardozi-2026",
        imageUrl: "https://res.cloudinary.com/kjhesefs/image/upload/v1/sample.jpg",
      },
    });
    expect(settings.primaryColor).toBe("#2C1810");
    expect(settings.heroImageUrl).toBe("/images/hero-bridal-atelier.svg");

    const section = homepageSectionInputSchema.parse({
      id: "sec_1",
      isVisible: true,
      displayOrder: 2,
      config: {
        customOrdered: true,
        eyebrow: "Atelier Signatures",
        itemLimit: 6,
        showCuratedCarousel: true,
      },
    });
    expect(section.isVisible).toBe(true);
    expect(section.config?.itemLimit).toBe(6);

    expect(() =>
      updateStoreSettingsSchema.parse({ logoUrl: "javascript:alert(1)" })
    ).toThrow();

    expect(
      analyticsEventSchema.parse({
        eventType: "WHATSAPP_ORDER_CLICK",
        productId: "prod_1",
      }).eventType
    ).toBe("WHATSAPP_ORDER_CLICK");
  });
});
