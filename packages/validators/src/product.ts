import { z } from "zod";
import { slugify } from "@repo/utils";

export const productVariantInputSchema = z.object({
  id: z.string().optional(),
  sku: z.string().trim().max(64).optional().nullable(),
  name: z.string().trim().min(1, "Variant name is required").max(120),
  attributes: z.record(z.string(), z.string()).default({}),
  priceOverridePaise: z.number().int().nonnegative().optional().nullable(),
  isActive: z.boolean().default(true),
  displayOrder: z.number().int().min(0).default(0),
});

export const productImageInputSchema = z.object({
  id: z.string().optional(),
  cloudinaryPublicId: z.string().trim().min(1).max(255),
  secureUrl: z.string().url(),
  width: z.number().int().positive().max(10000),
  height: z.number().int().positive().max(10000),
  format: z.string().trim().max(24),
  fileSizeBytes: z.number().int().nonnegative().max(100_000_000),
  altText: z.string().trim().max(240).default(""),
  displayOrder: z.number().int().min(0).default(0),
  isPrimary: z.boolean().default(false),
});

export const productModelInputSchema = z
  .object({
    modelUrl: z.string().trim().min(1).max(500),
    format: z.enum(["GLB", "GLTF"]).default("GLB"),
    posterImageUrl: z.string().url().optional().nullable(),
    fileSizeBytes: z.number().int().nonnegative().optional().nullable(),
    altDescription: z.string().trim().max(240).default(""),
  })
  .optional()
  .nullable();

export const createProductSchema = z.object({
  name: z.string().trim().min(2, "Product name is required").max(160),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(180)
    .transform((s) => slugify(s)),
  shortDescription: z.string().trim().min(5).max(320),
  fullDescription: z.string().trim().min(10).max(8000),
  basePricePaise: z.number().int().positive("Base price must be greater than zero"),
  originalPricePaise: z.number().int().positive().optional().nullable(),
  categoryId: z.string().min(1, "Category is required"),
  collectionIds: z.array(z.string().min(1)).default([]),
  attributes: z.record(z.string(), z.string()).default({}),
  specifications: z.record(z.string(), z.string()).default({}),
  isActive: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  isNewArrival: z.boolean().default(false),
  primaryColorFamily: z.string().trim().max(80).optional().nullable(),
  primaryShade: z.string().trim().max(80).optional().nullable(),
  primaryColorHex: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional()
    .nullable(),
  secondaryShade: z.string().trim().max(80).optional().nullable(),
  secondaryColorHex: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional()
    .nullable(),
  metallicAccent: z.string().trim().max(60).optional().nullable(),
  isDualTone: z.boolean().default(false),
  isMulticolour: z.boolean().default(false),
  paletteTone: z.string().trim().max(40).optional().nullable(),
  fabrics: z.array(z.string().trim().min(1).max(60)).default([]),
  embroideryTechniques: z.array(z.string().trim().min(1).max(60)).default([]),
  occasions: z.array(z.string().trim().min(1).max(60)).default([]),
  styles: z.array(z.string().trim().min(1).max(60)).default([]),
  motifs: z.array(z.string().trim().min(1).max(60)).default([]),
  embellishmentLevel: z.string().trim().max(40).optional().nullable(),
  silhouette: z.string().trim().max(80).optional().nullable(),
  neckline: z.string().trim().max(80).optional().nullable(),
  sleeveStyle: z.string().trim().max(80).optional().nullable(),
  borderStyle: z.string().trim().max(80).optional().nullable(),
  customizationAvailable: z.boolean().default(true),
  seoTitle: z.string().trim().max(160).optional().nullable(),
  seoDescription: z.string().trim().max(320).optional().nullable(),
  variants: z.array(productVariantInputSchema).min(1, "At least one variant is required"),
  images: z.array(productImageInputSchema).default([]),
  model3d: productModelInputSchema,
});

export const updateProductSchema = createProductSchema.partial();

function stringOrArrayToArray(val: unknown): string[] {
  if (Array.isArray(val)) {
    return val
      .flatMap((v) => String(v).split(","))
      .map((v) => v.trim())
      .filter(Boolean);
  }
  if (typeof val === "string") {
    return val
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean);
  }
  return [];
}

const multiValueField = z.preprocess(stringOrArrayToArray, z.array(z.string().max(80)));

export const productFilterQuerySchema = z.object({
  search: z.string().trim().max(160).optional(),
  q: z.string().trim().max(160).optional(),
  category: z.string().trim().max(120).optional(),
  categories: multiValueField.optional(),
  collection: z.string().trim().max(120).optional(),
  collections: multiValueField.optional(),
  minPricePaise: z.coerce.number().int().nonnegative().optional(),
  maxPricePaise: z.coerce.number().int().positive().optional(),
  color: z.string().trim().max(80).optional(),
  colorFamilies: multiValueField.optional(),
  shades: multiValueField.optional(),
  fabric: z.string().trim().max(80).optional(),
  fabrics: multiValueField.optional(),
  craft: z.string().trim().max(80).optional(),
  embroidery: multiValueField.optional(),
  occasion: z.string().trim().max(80).optional(),
  occasions: multiValueField.optional(),
  style: z.string().trim().max(80).optional(),
  styles: multiValueField.optional(),
  motif: z.string().trim().max(80).optional(),
  motifs: multiValueField.optional(),
  embellishment: z.string().trim().max(60).optional(),
  embellishmentLevels: multiValueField.optional(),
  size: z.string().trim().max(80).optional(),
  sizes: multiValueField.optional(),
  customizationAvailable: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
  featured: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
  newArrival: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
  discounted: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
  sort: z
    .enum(["featured", "relevance", "newest", "price_asc", "price_desc", "name_asc"])
    .default("featured"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(48).default(12),
});

const mediaUrlOrPathSchema = z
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

export const createCategorySchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .transform((s) => slugify(s)),
  description: z.string().trim().max(1000).optional().default(""),
  imageUrl: mediaUrlOrPathSchema.optional().nullable(),
  displayOrder: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
  seoTitle: z.string().trim().max(160).optional().nullable(),
  seoDescription: z.string().trim().max(320).optional().nullable(),
});

export const updateCategorySchema = createCategorySchema.partial().extend({
  isArchived: z.boolean().optional(),
});

export const createCollectionSchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .transform((s) => slugify(s)),
  description: z.string().trim().max(1000).optional().default(""),
  imageUrl: mediaUrlOrPathSchema.optional().nullable(),
  isFeatured: z.boolean().default(false),
  isActive: z.boolean().default(true),
  displayOrder: z.number().int().min(0).default(0),
  seoTitle: z.string().trim().max(160).optional().nullable(),
  seoDescription: z.string().trim().max(320).optional().nullable(),
  productIds: z.array(z.string()).optional(),
});

export const updateCollectionSchema = createCollectionSchema.partial().extend({
  isArchived: z.boolean().optional(),
});
