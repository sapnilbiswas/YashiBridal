import "dotenv/config";
import { prisma } from "../src/client";
import { DEFAULT_STORE_SETTINGS } from "@repo/config";
import {
  BRIDAL_COLOR_TAXONOMY,
  DEFAULT_BRIDAL_SYNONYM_RULES,
} from "@repo/utils";
import {
  AnalyticsEventType,
  CampaignStatus,
  ConsentStatus,
  HomepageSectionType,
  RecipientStatus,
  TemplateApprovalStatus,
  TemplateCategory,
} from "@prisma/client";
import {
  SEED_BRAND_DEFAULTS,
  SEED_CATEGORIES,
  SEED_COLLECTIONS,
  buildDemoCatalog100,
} from "./seed-catalog-data";

function assertDevelopmentDatabase() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error("DATABASE_URL is required before running database seed.");
  }
  const parsed = new URL(url);
  const isLocalHost =
    parsed.hostname === "localhost" ||
    parsed.hostname === "127.0.0.1" ||
    parsed.hostname === "::1";
  if (!isLocalHost && process.env.ALLOW_NON_LOCAL_SEED !== "true") {
    throw new Error(
      `Refusing to modify non-local database host (${parsed.hostname}). Set ALLOW_NON_LOCAL_SEED="true" only for explicit dev targets.`
    );
  }
}

async function main() {
  assertDevelopmentDatabase();
  console.log("Seeding Yashi Bridal development database (100 curated products across 10 categories)...");

  // 1. Store Settings (preserve custom admin overrides on existing rows)
  await prisma.storeSettings.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      brandName: DEFAULT_STORE_SETTINGS.brandName,
      brandTagline: DEFAULT_STORE_SETTINGS.brandTagline,
      logoUrl: SEED_BRAND_DEFAULTS.logoUrl,
      primaryColor: DEFAULT_STORE_SETTINGS.primaryColor,
      accentColor: DEFAULT_STORE_SETTINGS.accentColor,
      announcementBarText: DEFAULT_STORE_SETTINGS.announcementBarText,
      announcementBarEnabled: DEFAULT_STORE_SETTINGS.announcementBarEnabled,
      heroHeadline: DEFAULT_STORE_SETTINGS.heroHeadline,
      heroDescription: DEFAULT_STORE_SETTINGS.heroDescription,
      heroImageUrl: SEED_BRAND_DEFAULTS.heroImageUrl,
      heroModelUrl: "/models/bridal-medallion.glb",
      heroCtaLabel: DEFAULT_STORE_SETTINGS.heroCtaLabel,
      heroSecondaryCtaLabel: DEFAULT_STORE_SETTINGS.heroSecondaryCtaLabel,
      whatsappEnquiryNumber: DEFAULT_STORE_SETTINGS.whatsappEnquiryNumber,
      businessPhone: DEFAULT_STORE_SETTINGS.businessPhone,
      businessEmail: DEFAULT_STORE_SETTINGS.businessEmail,
      businessAddress: DEFAULT_STORE_SETTINGS.businessAddress,
      businessHours: DEFAULT_STORE_SETTINGS.businessHours,
      defaultEnquiryTemplate: DEFAULT_STORE_SETTINGS.defaultEnquiryTemplate,
      aboutContent: DEFAULT_STORE_SETTINGS.aboutContent,
      privacyNoticeContent: DEFAULT_STORE_SETTINGS.privacyNoticeContent,
      campaignTimezone: DEFAULT_STORE_SETTINGS.campaignTimezone,
      campaignConcurrency: DEFAULT_STORE_SETTINGS.campaignConcurrency,
      campaignDailyBudgetPaise: DEFAULT_STORE_SETTINGS.campaignDailyBudgetPaise,
      campaignMaxBudgetPaise: DEFAULT_STORE_SETTINGS.campaignMaxBudgetPaise,
      campaignMaxRecipients: DEFAULT_STORE_SETTINGS.campaignMaxRecipients,
      analyticsRetentionDays: DEFAULT_STORE_SETTINGS.analyticsRetentionDays,
      messageRetentionDays: DEFAULT_STORE_SETTINGS.messageRetentionDays,
      subscriptionEnabled: DEFAULT_STORE_SETTINGS.subscriptionEnabled,
      socialLinks: {
        instagram: "https://instagram.com",
        pinterest: "https://pinterest.com",
      },
      promotionalBanner: {
        enabled: true,
        eyebrow: "PRIVATE ATELIER APPOINTMENTS",
        title: "Bespoke Bridal Trousseau Consultations",
        subtitle:
          "Discuss custom colourways, blouse tailoring, and bridal delivery timelines directly with our stylists on WhatsApp.",
        ctaLabel: "Consult on WhatsApp",
        ctaHref: "/contact",
      },
    },
  });

  // 2. Homepage Sections
  const sections: Array<{
    sectionType: HomepageSectionType;
    title: string;
    subtitle: string;
    displayOrder: number;
    isVisible: boolean;
  }> = [
    {
      sectionType: "HERO",
      title: "Heirloom Craftsmanship",
      subtitle: "Handcrafted Bridal Couture",
      displayOrder: 1,
      isVisible: true,
    },
    {
      sectionType: "SHOP_BY_CATEGORY",
      title: "Explore by Category",
      subtitle: "From ceremonial bridal lehengas to timeless handloom Banarasi drapes.",
      displayOrder: 2,
      isVisible: true,
    },
    {
      sectionType: "FEATURED_PRODUCTS",
      title: "Signature Atelier Pieces",
      subtitle: "Our most requested couture silhouettes, made to order via WhatsApp enquiry.",
      displayOrder: 3,
      isVisible: true,
    },
    {
      sectionType: "PRODUCT_SPOTLIGHT",
      title: "In the Atelier Spotlight",
      subtitle: "Inspect craftsmanship, fabric drape, and customisation options up close.",
      displayOrder: 4,
      isVisible: true,
    },
    {
      sectionType: "NEW_ARRIVALS",
      title: "Latest From the Loom",
      subtitle: "Freshly unveiled ensembles from our Jaipur & Varanasi artisan workshops.",
      displayOrder: 5,
      isVisible: true,
    },
    {
      sectionType: "FEATURED_COLLECTIONS",
      title: "Curated Bridal Edits",
      subtitle: "Distinct seasonal capsules crafted with heritage Indian weaves.",
      displayOrder: 6,
      isVisible: true,
    },
    {
      sectionType: "EDITORIAL_STORY",
      title: "The Yashi Bridal Philosophy",
      subtitle: "Slow luxury rooted in karigar heritage.",
      displayOrder: 7,
      isVisible: true,
    },
    {
      sectionType: "PROMOTIONAL_BANNER",
      title: "Curated Bridal Selections",
      subtitle: "Explore signature couture ensembles ready for private WhatsApp styling.",
      displayOrder: 8,
      isVisible: true,
    },
    {
      sectionType: "WHATSAPP_CTA",
      title: "Direct WhatsApp Concierge",
      subtitle: "Have questions on measurements, custom hues, or timelines?",
      displayOrder: 9,
      isVisible: true,
    },
  ];

  await Promise.all(
    sections.map((s) =>
      prisma.homepageSection.upsert({
        where: { sectionType: s.sectionType },
        update: {},
        create: s,
      })
    )
  );

  // 3. Upsert 10 Categories
  const categoryMap: Record<string, string> = {};
  for (const cat of SEED_CATEGORIES) {
    const rec = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        description: cat.description,
        imageUrl: cat.imageUrl,
        displayOrder: cat.displayOrder,
        isActive: true,
        isArchived: false,
        seoTitle: cat.seoTitle,
        seoDescription: cat.seoDescription,
      },
      create: {
        name: cat.name,
        slug: cat.slug,
        description: cat.description,
        imageUrl: cat.imageUrl,
        displayOrder: cat.displayOrder,
        isActive: true,
        isArchived: false,
        seoTitle: cat.seoTitle,
        seoDescription: cat.seoDescription,
      },
    });
    categoryMap[cat.slug] = rec.id;
  }

  // 4. Upsert 6 Curated Collections
  const collectionMap: Record<string, string> = {};
  for (const col of SEED_COLLECTIONS) {
    const rec = await prisma.collection.upsert({
      where: { slug: col.slug },
      update: {
        name: col.name,
        description: col.description,
        imageUrl: col.imageUrl,
        isFeatured: col.isFeatured,
        isActive: true,
        isArchived: false,
        displayOrder: col.displayOrder,
        seoTitle: col.seoTitle,
        seoDescription: col.seoDescription,
      },
      create: {
        name: col.name,
        slug: col.slug,
        description: col.description,
        imageUrl: col.imageUrl,
        isFeatured: col.isFeatured,
        isActive: true,
        isArchived: false,
        displayOrder: col.displayOrder,
        seoTitle: col.seoTitle,
        seoDescription: col.seoDescription,
      },
    });
    collectionMap[col.slug] = rec.id;
  }

  // 5. Idempotently seed exactly 100 curated products (10 per category, 20 featured, 25 new, 30 discounted)
  const catalogSpecs = buildDemoCatalog100();
  const canonicalSlugs = catalogSpecs.map((p) => p.slug);

  // Clean up transient E2E rows or orphaned placeholder products outside our canonical 100-product catalog
  await prisma.product.deleteMany({
    where: { slug: { notIn: canonicalSlugs } },
  });

  // Upsert / batch-sync products cleanly
  const existingProducts = await prisma.product.findMany({
    where: { slug: { in: canonicalSlugs } },
    select: { id: true, slug: true },
  });
  const existingBySlug = new Map(existingProducts.map((p) => [p.slug, p.id]));

  const missingSpecs = catalogSpecs.filter((p) => !existingBySlug.has(p.slug));
  if (missingSpecs.length > 0) {
    await prisma.product.createMany({
      data: missingSpecs.map((p) => ({
        slug: p.slug,
        name: p.name,
        shortDescription: p.shortDescription,
        fullDescription: p.fullDescription,
        basePricePaise: p.basePricePaise,
        originalPricePaise: p.originalPricePaise,
        categoryId: categoryMap[p.categorySlug]!,
        attributes: p.attributes,
        specifications: p.specifications,
        isActive: true,
        isFeatured: p.isFeatured,
        isNewArrival: p.isNewArrival,
        isArchived: false,
        primaryColorFamily: p.primaryColorFamily,
        primaryShade: p.primaryShade,
        primaryColorHex: p.primaryColorHex,
        secondaryShade: p.secondaryShade,
        secondaryColorHex: p.secondaryColorHex,
        metallicAccent: p.metallicAccent,
        isDualTone: p.isDualTone,
        isMulticolour: p.isMulticolour,
        paletteTone: p.paletteTone,
        fabrics: p.fabrics,
        embroideryTechniques: p.embroideryTechniques,
        occasions: p.occasions,
        styles: p.styles,
        motifs: p.motifs,
        embellishmentLevel: p.embellishmentLevel,
        silhouette: p.silhouette,
        neckline: p.neckline,
        sleeveStyle: p.sleeveStyle,
        borderStyle: p.borderStyle,
        customizationAvailable: p.customizationAvailable,
        searchPopularityScore: p.searchPopularityScore,
        seoTitle: `${p.name} | Yashi Bridal`,
        seoDescription: p.shortDescription,
        createdAt: p.createdAt,
      })),
      skipDuplicates: true,
    });
  }

  // Update existing canonical products in bounded parallel batches of 20 so re-runs stay idempotent
  const toUpdate = catalogSpecs.filter((p) => existingBySlug.has(p.slug));
  for (let i = 0; i < toUpdate.length; i += 20) {
    const chunk = toUpdate.slice(i, i + 20);
    await Promise.all(
      chunk.map((p) =>
        prisma.product.update({
          where: { slug: p.slug },
          data: {
            name: p.name,
            shortDescription: p.shortDescription,
            fullDescription: p.fullDescription,
            basePricePaise: p.basePricePaise,
            originalPricePaise: p.originalPricePaise,
            categoryId: categoryMap[p.categorySlug]!,
            attributes: p.attributes,
            specifications: p.specifications,
            isActive: true,
            isFeatured: p.isFeatured,
            isNewArrival: p.isNewArrival,
            isArchived: false,
            primaryColorFamily: p.primaryColorFamily,
            primaryShade: p.primaryShade,
            primaryColorHex: p.primaryColorHex,
            secondaryShade: p.secondaryShade,
            secondaryColorHex: p.secondaryColorHex,
            metallicAccent: p.metallicAccent,
            isDualTone: p.isDualTone,
            isMulticolour: p.isMulticolour,
            paletteTone: p.paletteTone,
            fabrics: p.fabrics,
            embroideryTechniques: p.embroideryTechniques,
            occasions: p.occasions,
            styles: p.styles,
            motifs: p.motifs,
            embellishmentLevel: p.embellishmentLevel,
            silhouette: p.silhouette,
            neckline: p.neckline,
            sleeveStyle: p.sleeveStyle,
            borderStyle: p.borderStyle,
            customizationAvailable: p.customizationAvailable,
            searchPopularityScore: p.searchPopularityScore,
            seoTitle: `${p.name} | Yashi Bridal`,
            seoDescription: p.shortDescription,
            createdAt: p.createdAt,
          },
        })
      )
    );
  }

  const allSeededProducts = await prisma.product.findMany({
    where: { slug: { in: canonicalSlugs } },
    select: { id: true, slug: true },
  });
  const productIdBySlug = new Map(allSeededProducts.map((p) => [p.slug, p.id]));
  const allProductIds = allSeededProducts.map((p) => p.id);

  // Batch-replace variants, images, collections, and 3D models cleanly so repeat executions leave zero duplicates
  const allSkus = catalogSpecs.flatMap((p) => p.variants.map((v) => v.sku));
  const allPublicIds = catalogSpecs.flatMap((p) => p.images.map((i) => i.cloudinaryPublicId));

  await prisma.$transaction([
    prisma.productCollection.deleteMany({ where: { productId: { in: allProductIds } } }),
    prisma.variant.deleteMany({
      where: { OR: [{ productId: { in: allProductIds } }, { sku: { in: allSkus } }] },
    }),
    prisma.productImage.deleteMany({
      where: {
        OR: [
          { productId: { in: allProductIds } },
          { cloudinaryPublicId: { in: allPublicIds } },
          { cloudinaryPublicId: { startsWith: "dev/" } },
          { cloudinaryPublicId: { startsWith: "WhatsApp_Image_" } },
          { cloudinaryPublicId: { startsWith: "WhatsApp_Video_" } },
        ],
      },
    }),
    prisma.productModel.deleteMany({ where: { productId: { in: allProductIds } } }),
  ]);

  const collectionJoinRows: Array<{
    productId: string;
    collectionId: string;
    displayOrder: number;
  }> = [];
  const variantRows: Array<{
    productId: string;
    sku: string;
    name: string;
    attributes: Record<string, string>;
    priceOverridePaise: number | null;
    isActive: boolean;
    displayOrder: number;
  }> = [];
  const imageRows: Array<{
    productId: string;
    cloudinaryPublicId: string;
    secureUrl: string;
    width: number;
    height: number;
    format: string;
    fileSizeBytes: number;
    altText: string;
    displayOrder: number;
    isPrimary: boolean;
  }> = [];
  const modelRows: Array<{
    productId: string;
    modelUrl: string;
    format: string;
    posterImageUrl: string;
    altDescription: string;
  }> = [];

  for (const p of catalogSpecs) {
    const pid = productIdBySlug.get(p.slug)!;

    p.collectionSlugs.forEach((colSlug, idx) => {
      const colId = collectionMap[colSlug];
      if (colId) {
        collectionJoinRows.push({ productId: pid, collectionId: colId, displayOrder: idx });
      }
    });

    for (const v of p.variants) {
      variantRows.push({
        productId: pid,
        sku: v.sku,
        name: v.name,
        attributes: v.attributes,
        priceOverridePaise: v.priceOverridePaise,
        isActive: true,
        displayOrder: v.displayOrder,
      });
    }

    for (const img of p.images) {
      imageRows.push({
        productId: pid,
        cloudinaryPublicId: img.cloudinaryPublicId,
        secureUrl: img.secureUrl,
        width: img.width,
        height: img.height,
        format: img.format,
        fileSizeBytes: img.fileSizeBytes,
        altText: img.altText,
        displayOrder: img.displayOrder,
        isPrimary: img.isPrimary,
      });
    }

    if (p.modelUrl) {
      modelRows.push({
        productId: pid,
        modelUrl: p.modelUrl,
        format: "GLB",
        posterImageUrl: p.images[0]!.secureUrl,
        altDescription: `Interactive 3D showcase for ${p.name}`,
      });
    }
  }

  await prisma.productCollection.createMany({ data: collectionJoinRows, skipDuplicates: true });
  await prisma.variant.createMany({ data: variantRows, skipDuplicates: true });
  await prisma.productImage.createMany({ data: imageRows, skipDuplicates: true });
  if (modelRows.length > 0) {
    await prisma.productModel.createMany({ data: modelRows, skipDuplicates: true });
  }

  // 6. Contact Tags, Segments & Synthetic Dev Contacts
  const tagNames = ["Bridal VIP", "Retail", "Wholesale", "Jaipur Trunk Show"];
  const tagMap: Record<string, string> = {};
  for (const name of tagNames) {
    const t = await prisma.contactTag.upsert({
      where: { name },
      update: {},
      create: { name, color: name === "Bridal VIP" ? "#A67C52" : "#57534E" },
    });
    tagMap[name] = t.id;
  }

  const segmentDefs = [
    {
      name: "All Opted-In Bridal Clients",
      description: "All non-suppressed contacts with explicit OPTED_IN marketing consent.",
      rules: { consentStatuses: ["OPTED_IN"], excludeSuppressed: true },
    },
    {
      name: "Jaipur Trunk Show Opt-Ins",
      description: "Opted-in contacts tagged for Jaipur exhibition & VIP previews.",
      rules: {
        consentStatuses: ["OPTED_IN"],
        tagIds: [tagMap["Jaipur Trunk Show"]!],
        excludeSuppressed: true,
      },
    },
  ];
  for (const seg of segmentDefs) {
    await prisma.contactSegment.upsert({
      where: { name: seg.name },
      update: {},
      create: seg,
    });
  }

  const cities = ["Jaipur", "Delhi", "Mumbai", "Udaipur", "Ahmedabad", "Bengaluru"];
  const now = new Date();
  const sampleContactIds: string[] = [];

  for (let i = 1; i <= 24; i++) {
    const phone = `+91990000${String(i).padStart(4, "0")}`;
    const consentStatus: ConsentStatus =
      i <= 18 ? "OPTED_IN" : i <= 21 ? "OPTED_OUT" : "UNKNOWN";
    const isSuppressed = i === 21;

    const existing = await prisma.contact.findUnique({ where: { normalizedPhone: phone } });
    if (existing) {
      sampleContactIds.push(existing.id);
      continue;
    }

    const contact = await prisma.contact.create({
      data: {
        name: `Synthetic Client ${i}`,
        normalizedPhone: phone,
        email: i % 2 === 0 ? `synthetic${i}@example.invalid` : null,
        country: "IN",
        city: cities[i % cities.length],
        source: i <= 10 ? "WEBSITE_SUBSCRIPTION" : "TRUNK_SHOW_SIGNUP",
        consentStatus,
        consentTimestamp: consentStatus === "OPTED_IN" ? now : null,
        consentSource: consentStatus === "OPTED_IN" ? "SEED_DEV_CONSENT" : null,
        consentEvidenceRef: consentStatus === "OPTED_IN" ? `dev-seed-${i}` : null,
        unsubscribeAt: consentStatus === "OPTED_OUT" ? now : null,
        isSuppressed,
        suppressionReason: isSuppressed ? "Opted out via STOP" : null,
        tags: {
          create: [
            { tagId: tagMap[i % 2 === 0 ? "Bridal VIP" : "Retail"]! },
            ...(i <= 12 ? [{ tagId: tagMap["Jaipur Trunk Show"]! }] : []),
          ],
        },
        consentEvents: {
          create: {
            previousState: "UNKNOWN",
            newState: consentStatus,
            source: "DEV_SEED",
            evidenceRef: `dev-seed-${i}`,
          },
        },
      },
    });
    sampleContactIds.push(contact.id);
  }

  // 7. Mock WhatsApp Templates
  const templateDefs = [
    {
      metaTemplateId: "mock_tmpl_royal_zardozi_launch",
      name: "royal_zardozi_launch_2026",
      language: "en",
      category: TemplateCategory.MARKETING,
      approvalStatus: TemplateApprovalStatus.APPROVED,
      headerType: "IMAGE",
      headerText: null,
      bodyText:
        "Namaste {{1}}, our Royal Zardozi 2026 bridal collection is now unveiled. Explore {{2}} and book a private WhatsApp styling session with Yashi Bridal.",
      footerText: "Reply STOP to opt out of updates.",
      buttons: [
        { type: "URL", text: "View Collection", url: "https://example.com/collections/royal-zardozi-2026" },
      ],
      variables: ["1", "2"],
      lastSyncedAt: now,
    },
    {
      metaTemplateId: "mock_tmpl_trunk_show_invite",
      name: "atelier_trunk_show_invite",
      language: "en",
      category: TemplateCategory.MARKETING,
      approvalStatus: TemplateApprovalStatus.APPROVED,
      headerType: "TEXT",
      headerText: "Private Atelier Preview",
      bodyText:
        "Hello {{1}}, you are invited to preview {{2}}. Reserve your preferred slot directly on WhatsApp.",
      footerText: "Reply STOP to unsubscribe.",
      buttons: [{ type: "QUICK_REPLY", text: "Book Appointment" }],
      variables: ["1", "2"],
      lastSyncedAt: now,
    },
    {
      metaTemplateId: "mock_tmpl_enquiry_followup",
      name: "atelier_enquiry_followup",
      language: "en",
      category: TemplateCategory.UTILITY,
      approvalStatus: TemplateApprovalStatus.APPROVED,
      headerType: "NONE",
      headerText: null,
      bodyText:
        "Hello {{1}}, following up on your enquiry for {{2}}. Our stylist is available to share fabric swatches and custom sizing details.",
      footerText: "Yashi Bridal Concierge",
      buttons: [],
      variables: ["1", "2"],
      lastSyncedAt: now,
    },
  ];

  let firstTemplateId = "";
  for (const t of templateDefs) {
    const rec = await prisma.whatsAppTemplate.upsert({
      where: { name_language: { name: t.name, language: t.language } },
      update: {},
      create: t,
    });
    if (!firstTemplateId) firstTemplateId = rec.id;
  }

  // 8. Sample Mock Campaign
  const existingCamp = await prisma.campaign.findFirst({
    where: { name: "[DEV MOCK] Royal Zardozi Preview" },
  });
  if (!existingCamp && firstTemplateId && sampleContactIds.length >= 10) {
    const camp = await prisma.campaign.create({
      data: {
        name: "[DEV MOCK] Royal Zardozi Preview",
        description: "Sample simulated dry-run campaign created during database seeding.",
        purpose: "COLLECTION_LAUNCH",
        templateId: firstTemplateId,
        templateSnapshot: templateDefs[0]!,
        status: CampaignStatus.COMPLETED,
        audienceConfig: { mode: "ALL_OPTED_IN" },
        variableMappings: [
          { variableKey: "1", source: "CONTACT_NAME", fallbackValue: "Guest" },
          { variableKey: "2", source: "STATIC", staticValue: "Royal Zardozi 2026" },
        ],
        startedAt: now,
        completedAt: now,
        totalSelectedCount: 24,
        eligibleCount: 10,
        excludedOptedOutCount: 3,
        excludedSuppressedCount: 1,
        excludedConsentCount: 3,
        estimatedCostPaise: 860,
        isDryRun: true,
      },
    });

    await prisma.campaignRecipient.createMany({
      data: sampleContactIds.slice(0, 10).map((cid, idx) => ({
        campaignId: camp.id,
        contactId: cid,
        recipientPhone: `+91990000${String(idx + 1).padStart(4, "0")}`,
        recipientName: `Synthetic Client ${idx + 1}`,
        variableSnapshot: { "1": `Synthetic Client ${idx + 1}`, "2": "Royal Zardozi 2026" },
        status:
          idx < 6
            ? RecipientStatus.READ
            : idx < 8
              ? RecipientStatus.DELIVERED
              : idx === 8
                ? RecipientStatus.SENT
                : RecipientStatus.FAILED,
        attemptCount: 1,
        providerMessageId: `mock_wamid_seed_${idx + 1}`,
        submittedAt: now,
        sentAt: now,
        deliveredAt: idx < 8 ? now : null,
        readAt: idx < 6 ? now : null,
        failureCode: idx === 9 ? "MOCK_131026" : null,
        failureReason: idx === 9 ? "Simulated undeliverable number" : null,
      })),
    });
  }

  // 9. Sample Analytics Events (including genuine search telemetry for dev dashboards)
  const existingEvents = await prisma.analyticsEvent.count();
  if (existingEvents === 0 && allProductIds.length > 0) {
    const events: Array<{
      eventType: AnalyticsEventType;
      productId: string | null;
      searchQuery?: string | null;
      searchResultCount?: number | null;
      searchEngine?: string | null;
      path: string;
    }> = [];
    for (let i = 0; i < 40; i++) {
      const pid = allProductIds[i % allProductIds.length]!;
      events.push({
        eventType: i % 4 === 0 ? "WHATSAPP_ORDER_CLICK" : "PRODUCT_VIEW",
        productId: pid,
        path: "/products",
      });
    }
    const sampleQueries = [
      { q: "bridal lehenga", count: 10 },
      { q: "banarasi silk saree", count: 8 },
      { q: "champagne gold reception", count: 6 },
      { q: "zardozi dupatta", count: 5 },
      { q: "emerald green silk under 50000", count: 4 },
    ];
    for (const s of sampleQueries) {
      events.push({
        eventType: "SEARCH",
        productId: allProductIds[0]!,
        searchQuery: s.q,
        searchResultCount: s.count,
        searchEngine: "postgres_fallback",
        path: `/search?q=${encodeURIComponent(s.q)}`,
      });
    }
    await prisma.analyticsEvent.createMany({ data: events });
  }

  // 10. Search Color Definitions, Synonym Rules & Index State
  for (const colDef of BRIDAL_COLOR_TAXONOMY) {
    await prisma.searchColorDefinition.upsert({
      where: { slug: colDef.slug },
      update: {
        shadeName: colDef.shadeName,
        colorFamily: colDef.colorFamily,
        hexPrimary: colDef.hexPrimary,
        hexSecondary: colDef.hexSecondary ?? null,
        isDualTone: colDef.isDualTone,
        isMetallic: colDef.isMetallic,
        isMulticolour: colDef.isMulticolour,
        paletteTone: colDef.paletteTone,
        aliases: colDef.aliases,
        displayOrder: colDef.displayOrder,
        isActive: true,
      },
      create: {
        shadeName: colDef.shadeName,
        slug: colDef.slug,
        colorFamily: colDef.colorFamily,
        hexPrimary: colDef.hexPrimary,
        hexSecondary: colDef.hexSecondary ?? null,
        isDualTone: colDef.isDualTone,
        isMetallic: colDef.isMetallic,
        isMulticolour: colDef.isMulticolour,
        paletteTone: colDef.paletteTone,
        aliases: colDef.aliases,
        displayOrder: colDef.displayOrder,
        isActive: true,
      },
    });
  }

  for (const syn of DEFAULT_BRIDAL_SYNONYM_RULES) {
    await prisma.searchSynonymRule.upsert({
      where: { groupKey: syn.groupKey },
      update: {
        label: syn.label,
        terms: syn.terms,
        ruleType: syn.ruleType,
        boostWeight: syn.boostWeight,
        notes: syn.notes,
        isActive: true,
      },
      create: {
        groupKey: syn.groupKey,
        label: syn.label,
        terms: syn.terms,
        ruleType: syn.ruleType,
        boostWeight: syn.boostWeight,
        notes: syn.notes,
        isActive: true,
      },
    });
  }

  await prisma.searchIndexState.upsert({
    where: { id: "default" },
    update: {
      indexedDocCount: allProductIds.length,
      lastSyncAt: new Date(),
    },
    create: {
      id: "default",
      aliasName: "yashi_products_active",
      indexedDocCount: allProductIds.length,
      lastSyncAt: new Date(),
      lastEngineUsed: process.env.ELASTICSEARCH_URL ? "elasticsearch" : "postgres_fallback",
      lastStatus: process.env.ELASTICSEARCH_URL ? "READY" : "FALLBACK_ONLY",
    },
  });

  console.log(
    `Seed completed: ${allProductIds.length} products, ${SEED_CATEGORIES.length} categories, ${SEED_COLLECTIONS.length} collections, ${variantRows.length} variants, ${imageRows.length} images/videos, ${BRIDAL_COLOR_TAXONOMY.length} color swatches, ${DEFAULT_BRIDAL_SYNONYM_RULES.length} synonym rules.`
  );
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
