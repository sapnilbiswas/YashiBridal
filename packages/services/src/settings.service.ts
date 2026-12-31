import { prisma, Prisma } from "@repo/database";
import { DEFAULT_STORE_SETTINGS, STOREFRONT_CACHE_TAGS } from "@repo/config";
import { triggerStorefrontRevalidation } from "@repo/integrations/revalidation";
import { updateStoreSettingsSchema, homepageSectionInputSchema } from "@repo/validators";
import { recordAuditLog } from "./audit.service";
import { z } from "zod";

export async function getStoreSettings() {
  const existing = await prisma.storeSettings.findUnique({
    where: { id: "default" },
  });
  if (existing) return existing;

  return prisma.storeSettings.create({
    data: {
      id: "default",
      brandName: DEFAULT_STORE_SETTINGS.brandName,
      brandTagline: DEFAULT_STORE_SETTINGS.brandTagline,
      primaryColor: DEFAULT_STORE_SETTINGS.primaryColor,
      accentColor: DEFAULT_STORE_SETTINGS.accentColor,
      announcementBarText: DEFAULT_STORE_SETTINGS.announcementBarText,
      announcementBarEnabled: DEFAULT_STORE_SETTINGS.announcementBarEnabled,
      heroHeadline: DEFAULT_STORE_SETTINGS.heroHeadline,
      heroDescription: DEFAULT_STORE_SETTINGS.heroDescription,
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
      socialLinks: {},
      promotionalBanner: { enabled: false, title: "" },
    },
  });
}

export async function getHomepageSections() {
  return prisma.homepageSection.findMany({
    orderBy: { displayOrder: "asc" },
  });
}

export async function updateStoreSettings(
  rawInput: unknown,
  actor: { id: string; email: string }
) {
  const data = updateStoreSettingsSchema.parse(rawInput);

  await getStoreSettings();

  const updated = await prisma.storeSettings.update({
    where: { id: "default" },
    data: {
      ...(data.brandName !== undefined ? { brandName: data.brandName } : {}),
      ...(data.brandTagline !== undefined ? { brandTagline: data.brandTagline } : {}),
      ...(data.logoUrl !== undefined ? { logoUrl: data.logoUrl || null } : {}),
      ...(data.faviconUrl !== undefined ? { faviconUrl: data.faviconUrl || null } : {}),
      ...(data.primaryColor !== undefined ? { primaryColor: data.primaryColor } : {}),
      ...(data.accentColor !== undefined ? { accentColor: data.accentColor } : {}),
      ...(data.announcementBarText !== undefined
        ? { announcementBarText: data.announcementBarText }
        : {}),
      ...(data.announcementBarEnabled !== undefined
        ? { announcementBarEnabled: data.announcementBarEnabled }
        : {}),
      ...(data.heroHeadline !== undefined ? { heroHeadline: data.heroHeadline } : {}),
      ...(data.heroDescription !== undefined ? { heroDescription: data.heroDescription } : {}),
      ...(data.heroImageUrl !== undefined ? { heroImageUrl: data.heroImageUrl || null } : {}),
      ...(data.heroModelUrl !== undefined ? { heroModelUrl: data.heroModelUrl || null } : {}),
      ...(data.heroCtaLabel !== undefined ? { heroCtaLabel: data.heroCtaLabel } : {}),
      ...(data.heroSecondaryCtaLabel !== undefined
        ? { heroSecondaryCtaLabel: data.heroSecondaryCtaLabel }
        : {}),
      ...(data.whatsappEnquiryNumber !== undefined
        ? { whatsappEnquiryNumber: data.whatsappEnquiryNumber }
        : {}),
      ...(data.businessPhone !== undefined ? { businessPhone: data.businessPhone } : {}),
      ...(data.businessEmail !== undefined ? { businessEmail: data.businessEmail } : {}),
      ...(data.businessAddress !== undefined ? { businessAddress: data.businessAddress } : {}),
      ...(data.businessHours !== undefined ? { businessHours: data.businessHours } : {}),
      ...(data.socialLinks !== undefined
        ? { socialLinks: data.socialLinks as Prisma.InputJsonValue }
        : {}),
      ...(data.promotionalBanner !== undefined
        ? { promotionalBanner: data.promotionalBanner as Prisma.InputJsonValue }
        : {}),
      ...(data.defaultEnquiryTemplate !== undefined
        ? { defaultEnquiryTemplate: data.defaultEnquiryTemplate }
        : {}),
      ...(data.aboutContent !== undefined ? { aboutContent: data.aboutContent } : {}),
      ...(data.privacyNoticeContent !== undefined
        ? { privacyNoticeContent: data.privacyNoticeContent }
        : {}),
      ...(data.campaignTimezone !== undefined ? { campaignTimezone: data.campaignTimezone } : {}),
      ...(data.campaignConcurrency !== undefined
        ? { campaignConcurrency: data.campaignConcurrency }
        : {}),
      ...(data.campaignDailyBudgetPaise !== undefined
        ? { campaignDailyBudgetPaise: data.campaignDailyBudgetPaise }
        : {}),
      ...(data.campaignMaxBudgetPaise !== undefined
        ? { campaignMaxBudgetPaise: data.campaignMaxBudgetPaise }
        : {}),
      ...(data.campaignMaxRecipients !== undefined
        ? { campaignMaxRecipients: data.campaignMaxRecipients }
        : {}),
      ...(data.analyticsRetentionDays !== undefined
        ? { analyticsRetentionDays: data.analyticsRetentionDays }
        : {}),
      ...(data.messageRetentionDays !== undefined
        ? { messageRetentionDays: data.messageRetentionDays }
        : {}),
      ...(data.subscriptionEnabled !== undefined
        ? { subscriptionEnabled: data.subscriptionEnabled }
        : {}),
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: "STORE_SETTINGS_UPDATED",
    resourceType: "StoreSettings",
    resourceId: "default",
    metadata: { updatedKeys: Object.keys(data) },
  });

  await triggerStorefrontRevalidation({
    tags: [STOREFRONT_CACHE_TAGS.SETTINGS, STOREFRONT_CACHE_TAGS.HOMEPAGE],
    paths: ["/", "/about", "/contact", "/privacy", "/products"],
    reason: "store_settings_updated",
  });

  return updated;
}

export async function updateHomepageSections(
  rawSections: unknown,
  actor: { id: string; email: string }
) {
  const sections = z.array(homepageSectionInputSchema).parse(rawSections);

  await prisma.$transaction(
    sections.map((s) =>
      prisma.homepageSection.update({
        where: { id: s.id },
        data: {
          isVisible: s.isVisible,
          displayOrder: s.displayOrder,
          ...(s.title !== undefined && s.title !== null ? { title: s.title } : {}),
          ...(s.subtitle !== undefined && s.subtitle !== null ? { subtitle: s.subtitle } : {}),
          ...(s.config !== undefined ? { config: s.config as Prisma.InputJsonValue } : {}),
        },
      })
    )
  );

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: "HOMEPAGE_SECTIONS_UPDATED",
    resourceType: "HomepageSection",
    metadata: { count: sections.length },
  });

  await triggerStorefrontRevalidation({
    tags: [STOREFRONT_CACHE_TAGS.HOMEPAGE],
    paths: ["/"],
    reason: "homepage_sections_updated",
  });

  return getHomepageSections();
}
