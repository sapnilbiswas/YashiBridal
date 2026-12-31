import { z } from "zod";
import { isValidWhatsAppBusinessNumber } from "@repo/utils";

const hexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Must be a valid 6-digit hex color");

const urlOrRelativePathSchema = z
  .string()
  .trim()
  .max(1000)
  .refine(
    (val) => {
      if (!val) return true;
      if (val.startsWith("/") && !val.startsWith("//")) return true;
      try {
        const u = new URL(val);
        return u.protocol === "https:" || u.protocol === "http:";
      } catch {
        return false;
      }
    },
    { message: "Must be an http(s) URL or a site-relative / path" }
  );

export const updateStoreSettingsSchema = z.object({
  brandName: z.string().trim().min(2).max(100).optional(),
  brandTagline: z.string().trim().max(200).optional(),
  logoUrl: urlOrRelativePathSchema.optional().nullable(),
  faviconUrl: urlOrRelativePathSchema.optional().nullable(),
  primaryColor: hexColorSchema.optional(),
  accentColor: hexColorSchema.optional(),
  announcementBarText: z.string().trim().max(240).optional(),
  announcementBarEnabled: z.boolean().optional(),
  heroHeadline: z.string().trim().min(3).max(180).optional(),
  heroDescription: z.string().trim().max(600).optional(),
  heroImageUrl: urlOrRelativePathSchema.optional().nullable(),
  heroModelUrl: urlOrRelativePathSchema.optional().nullable(),
  heroCtaLabel: z.string().trim().max(60).optional(),
  heroSecondaryCtaLabel: z.string().trim().max(60).optional(),
  whatsappEnquiryNumber: z
    .string()
    .trim()
    .refine(isValidWhatsAppBusinessNumber, {
      message: "Must be a valid international phone number starting with + and country code",
    })
    .optional(),
  businessPhone: z.string().trim().max(40).optional(),
  businessEmail: z.string().trim().email().optional().or(z.literal("")),
  businessAddress: z.string().trim().max(500).optional(),
  businessHours: z.string().trim().max(200).optional(),
  socialLinks: z
    .object({
      instagram: urlOrRelativePathSchema.optional().or(z.literal("")),
      facebook: urlOrRelativePathSchema.optional().or(z.literal("")),
      pinterest: urlOrRelativePathSchema.optional().or(z.literal("")),
      youtube: urlOrRelativePathSchema.optional().or(z.literal("")),
    })
    .optional(),
  promotionalBanner: z
    .object({
      enabled: z.boolean(),
      eyebrow: z.string().max(80).optional(),
      title: z.string().max(160),
      subtitle: z.string().max(320).optional(),
      ctaLabel: z.string().max(60).optional(),
      ctaHref: z.string().max(200).optional(),
      imageUrl: urlOrRelativePathSchema.optional().or(z.literal("")),
    })
    .optional(),
  defaultEnquiryTemplate: z.string().trim().max(300).optional(),
  aboutContent: z.string().trim().max(6000).optional(),
  privacyNoticeContent: z.string().trim().max(8000).optional(),
  campaignTimezone: z.string().trim().max(60).optional(),
  campaignConcurrency: z.number().int().min(1).max(20).optional(),
  campaignDailyBudgetPaise: z.number().int().positive().optional(),
  campaignMaxBudgetPaise: z.number().int().positive().optional(),
  campaignMaxRecipients: z.number().int().min(1).max(100000).optional(),
  analyticsRetentionDays: z.number().int().min(7).max(730).optional(),
  messageRetentionDays: z.number().int().min(30).max(1095).optional(),
  subscriptionEnabled: z.boolean().optional(),
});

export const homepageSectionConfigSchema = z
  .object({
    customOrdered: z.boolean().optional(),
    eyebrow: z.string().trim().max(120).optional().nullable(),
    ctaLabel: z.string().trim().max(60).optional().nullable(),
    ctaHref: z.string().trim().max(200).optional().nullable(),
    itemLimit: z.number().int().min(1).max(24).optional().nullable(),
    pinnedProductId: z.string().trim().max(80).optional().nullable(),
    pinnedCollectionId: z.string().trim().max(80).optional().nullable(),
    secondaryImageUrl: urlOrRelativePathSchema.optional().nullable(),
    storyPillars: z
      .array(
        z.object({
          title: z.string().trim().max(80),
          description: z.string().trim().max(240),
        })
      )
      .max(4)
      .optional(),
    showCuratedCarousel: z.boolean().optional(),
    curatedCarouselEyebrow: z.string().trim().max(120).optional().nullable(),
    curatedCarouselTitle: z.string().trim().max(140).optional().nullable(),
    curatedCarouselCtaLabel: z.string().trim().max(60).optional().nullable(),
    curatedCarouselLimit: z.number().int().min(2).max(16).optional().nullable(),
  })
  .passthrough();

export const homepageSectionInputSchema = z.object({
  id: z.string(),
  isVisible: z.boolean(),
  displayOrder: z.number().int().min(0),
  title: z.string().trim().max(140).optional().nullable(),
  subtitle: z.string().trim().max(320).optional().nullable(),
  config: homepageSectionConfigSchema.optional(),
});
