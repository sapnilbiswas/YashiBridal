import { unstable_cache } from "next/cache";
import { DEFAULT_STORE_SETTINGS, STOREFRONT_CACHE_TAGS } from "@repo/config";
import {
  discoverProducts as rawDiscoverProducts,
  getHomepageSections,
  getPublicCategoryBySlug as rawGetPublicCategoryBySlug,
  getPublicCollectionBySlug as rawGetPublicCollectionBySlug,
  getPublicProductBySlug as rawGetPublicProductBySlug,
  getStoreSettings,
  listPublicCategories,
  listPublicCollections,
  listPublicFilterFacets,
  listPublicProducts as rawListPublicProducts,
  searchCatalogueAutocompleteEnhanced as rawSearchAutocompleteEnhanced,
} from "@repo/services";

const isBuildPhase = () => process.env.NEXT_PHASE === "phase-production-build";

export async function withBuildFallback<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (isBuildPhase()) return fallback;
    throw err;
  }
}

const BUILD_FALLBACK_SETTINGS = {
  id: "default",
  brandName: DEFAULT_STORE_SETTINGS.brandName,
  brandTagline: DEFAULT_STORE_SETTINGS.brandTagline,
  logoUrl: null as string | null,
  faviconUrl: null as string | null,
  primaryColor: DEFAULT_STORE_SETTINGS.primaryColor,
  accentColor: DEFAULT_STORE_SETTINGS.accentColor,
  announcementBarText: DEFAULT_STORE_SETTINGS.announcementBarText,
  announcementBarEnabled: DEFAULT_STORE_SETTINGS.announcementBarEnabled,
  heroHeadline: DEFAULT_STORE_SETTINGS.heroHeadline,
  heroDescription: DEFAULT_STORE_SETTINGS.heroDescription,
  heroImageUrl: null as string | null,
  heroModelUrl: null as string | null,
  heroCtaLabel: DEFAULT_STORE_SETTINGS.heroCtaLabel,
  heroSecondaryCtaLabel: DEFAULT_STORE_SETTINGS.heroSecondaryCtaLabel,
  whatsappEnquiryNumber: DEFAULT_STORE_SETTINGS.whatsappEnquiryNumber,
  businessPhone: DEFAULT_STORE_SETTINGS.businessPhone,
  businessEmail: DEFAULT_STORE_SETTINGS.businessEmail,
  businessAddress: DEFAULT_STORE_SETTINGS.businessAddress,
  businessHours: DEFAULT_STORE_SETTINGS.businessHours,
  socialLinks: {},
  promotionalBanner: { enabled: false, title: "" },
  costProtectionConfig: {},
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
  updatedAt: new Date(0),
} satisfies Awaited<ReturnType<typeof getStoreSettings>>;

export function searchParamsToQueryRecord(
  resolved: Record<string, string | string[] | undefined>
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(resolved)) {
    if (Array.isArray(v)) {
      out[k] = v;
    } else if (typeof v === "string") {
      out[k] = v;
    }
  }
  return out;
}

function stableQueryKey(queryRecord: Record<string, unknown>): string {
  const sortedKeys = Object.keys(queryRecord).sort();
  const normalized: Record<string, unknown> = {};
  for (const key of sortedKeys) {
    const val = queryRecord[key];
    normalized[key] = Array.isArray(val) ? [...val].sort() : val;
  }
  return JSON.stringify(normalized);
}

export const getCachedStoreSettings = unstable_cache(
  async () => withBuildFallback(() => getStoreSettings(), BUILD_FALLBACK_SETTINGS),
  ["store-settings-v2"],
  { revalidate: 60, tags: [STOREFRONT_CACHE_TAGS.SETTINGS] }
);

export const getCachedHomepageSections = unstable_cache(
  async () => withBuildFallback(() => getHomepageSections(), []),
  ["homepage-sections"],
  { revalidate: 300, tags: [STOREFRONT_CACHE_TAGS.HOMEPAGE] }
);

export const getCachedCategories = unstable_cache(
  async () => withBuildFallback(() => listPublicCategories(), []),
  ["public-categories"],
  { revalidate: 300, tags: [STOREFRONT_CACHE_TAGS.CATEGORIES] }
);

export const getCachedCollections = unstable_cache(
  async (featuredOnly = false) =>
    withBuildFallback(() => listPublicCollections(featuredOnly), []),
  ["public-collections"],
  { revalidate: 300, tags: [STOREFRONT_CACHE_TAGS.COLLECTIONS] }
);

const BUILD_FALLBACK_DISCOVERY_RESULT = {
  items: [],
  total: 0,
  page: 1,
  pageSize: 20,
  totalPages: 1,
  engine: "postgres_fallback" as const,
  latencyMs: 0,
  parsedIntent: {
    rawQuery: "",
    normalizedQuery: "",
    textTokens: [],
    extractedColorFamilies: [],
    extractedShades: [],
    extractedFabrics: [],
    extractedEmbroidery: [],
    extractedOccasions: [],
    extractedStyles: [],
    extractedMotifs: [],
    extractedEmbellishmentLevels: [],
    extractedCategorySlugs: [],
    expandedTerms: [],
    residualTokens: [],
    extractedPaletteTones: [],
    highlights: [],
  },
  didYouMean: null,
  relatedCategories: [],
  facets: {
    categories: [],
    collections: [],
    colorFamilies: [],
    shades: [],
    fabrics: [],
    embroidery: [],
    occasions: [],
    styles: [],
    motifs: [],
    embellishmentLevels: [],
    sizes: [],
    customizationOptions: [],
    priceRanges: [],
    featuredCount: 0,
    newArrivalsCount: 0,
    discountedCount: 0,
    minPricePaise: 0,
    maxPricePaise: 0,
  },
};

export const getCachedFeaturedProducts = unstable_cache(
  async () =>
    withBuildFallback(
      () => rawDiscoverProducts({ featured: "true", sort: "featured", page: 1, pageSize: 20 }),
      BUILD_FALLBACK_DISCOVERY_RESULT
    ),
  ["featured-products"],
  { revalidate: 300, tags: [STOREFRONT_CACHE_TAGS.PRODUCTS] }
);

export const getCachedNewestProducts = unstable_cache(
  async () =>
    withBuildFallback(
      () => rawDiscoverProducts({ sort: "newest", page: 1, pageSize: 12 }),
      { ...BUILD_FALLBACK_DISCOVERY_RESULT, pageSize: 12 }
    ),
  ["newest-products"],
  { revalidate: 300, tags: [STOREFRONT_CACHE_TAGS.PRODUCTS] }
);

export const getCachedFilterFacets = unstable_cache(
  async () =>
    withBuildFallback(() => listPublicFilterFacets(), {
      colors: [],
      fabrics: [],
      crafts: [],
      minPricePaise: 0,
      maxPricePaise: 0,
      discoveryFacets: BUILD_FALLBACK_DISCOVERY_RESULT.facets,
    }),
  ["public-filter-facets-v3"],
  { revalidate: 300, tags: [STOREFRONT_CACHE_TAGS.PRODUCTS] }
);

const discoverByStableKey = unstable_cache(
  async (serializedQuery: string) => {
    const parsed = JSON.parse(serializedQuery) as Record<string, unknown>;
    return rawDiscoverProducts(parsed);
  },
  ["public-discover-products-v1"],
  {
    revalidate: 300,
    tags: [
      STOREFRONT_CACHE_TAGS.PRODUCTS,
      STOREFRONT_CACHE_TAGS.CATEGORIES,
      STOREFRONT_CACHE_TAGS.COLLECTIONS,
    ],
  }
);

export async function discoverProducts(queryRecord: Record<string, unknown>) {
  return discoverByStableKey(stableQueryKey(queryRecord));
}

export const getPublicProductBySlug = unstable_cache(
  async (slug: string) => rawGetPublicProductBySlug(slug),
  ["public-product-by-slug-v1"],
  {
    revalidate: 300,
    tags: [STOREFRONT_CACHE_TAGS.PRODUCTS, STOREFRONT_CACHE_TAGS.CATEGORIES],
  }
);

export const getPublicCategoryBySlug = unstable_cache(
  async (slug: string) => rawGetPublicCategoryBySlug(slug),
  ["public-category-by-slug-v1"],
  { revalidate: 300, tags: [STOREFRONT_CACHE_TAGS.CATEGORIES] }
);

export const getPublicCollectionBySlug = unstable_cache(
  async (slug: string) => rawGetPublicCollectionBySlug(slug),
  ["public-collection-by-slug-v1"],
  { revalidate: 300, tags: [STOREFRONT_CACHE_TAGS.COLLECTIONS] }
);

export const searchCatalogueAutocompleteEnhanced = unstable_cache(
  async (query: string) => rawSearchAutocompleteEnhanced(query),
  ["public-search-autocomplete-v1"],
  {
    revalidate: 180,
    tags: [
      STOREFRONT_CACHE_TAGS.PRODUCTS,
      STOREFRONT_CACHE_TAGS.CATEGORIES,
      STOREFRONT_CACHE_TAGS.COLLECTIONS,
    ],
  }
);

export async function listPublicProducts(queryRecord: Record<string, unknown>) {
  if (Object.keys(queryRecord).length === 0) {
    return rawListPublicProducts(queryRecord);
  }
  return discoverProducts(queryRecord);
}
