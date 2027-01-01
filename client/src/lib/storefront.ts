import { unstable_cache } from "next/cache";
import { STOREFRONT_CACHE_TAGS } from "@repo/config";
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
  async () => getStoreSettings(),
  ["store-settings-v2"],
  { revalidate: 60, tags: [STOREFRONT_CACHE_TAGS.SETTINGS] }
);

export const getCachedHomepageSections = unstable_cache(
  async () => getHomepageSections(),
  ["homepage-sections"],
  { revalidate: 300, tags: [STOREFRONT_CACHE_TAGS.HOMEPAGE] }
);

export const getCachedCategories = unstable_cache(
  async () => listPublicCategories(),
  ["public-categories"],
  { revalidate: 300, tags: [STOREFRONT_CACHE_TAGS.CATEGORIES] }
);

export const getCachedCollections = unstable_cache(
  async (featuredOnly = false) => listPublicCollections(featuredOnly),
  ["public-collections"],
  { revalidate: 300, tags: [STOREFRONT_CACHE_TAGS.COLLECTIONS] }
);

export const getCachedFeaturedProducts = unstable_cache(
  async () => rawDiscoverProducts({ featured: "true", sort: "featured", page: 1, pageSize: 20 }),
  ["featured-products"],
  { revalidate: 300, tags: [STOREFRONT_CACHE_TAGS.PRODUCTS] }
);

export const getCachedNewestProducts = unstable_cache(
  async () => rawDiscoverProducts({ sort: "newest", page: 1, pageSize: 12 }),
  ["newest-products"],
  { revalidate: 300, tags: [STOREFRONT_CACHE_TAGS.PRODUCTS] }
);

export const getCachedFilterFacets = unstable_cache(
  async () => listPublicFilterFacets(),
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
