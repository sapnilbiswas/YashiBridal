import type { Client } from "@elastic/elasticsearch";
import { prisma } from "@repo/database";
import {
  buildElasticsearchSearchRequest,
  getElasticsearchAliasName,
  getSharedElasticsearchClient,
  isElasticsearchConfigured,
  type EsProductFilterInput,
  type WeightedRelatedCluster,
} from "@repo/integrations/elasticsearch";
import type {
  ColorSwatchFacet,
  FacetBucket,
  ParsedBridalIntent,
  SearchAutocompleteResult,
  SearchDiscoveryResult,
  SearchEngineMode,
  SearchFacetsSummary,
  SearchRelevanceHitDebug,
} from "@repo/types";
import {
  BRIDAL_COLOR_TAXONOMY,
  DEFAULT_BRIDAL_SYNONYM_RULES,
  isVideoMedia,
  normalizeBridalQueryText,
  parseBridalSearchQuery,
  resolveColorDefinition,
  slugify,
  type BridalSynonymSeedEntry,
} from "@repo/utils";
import { productFilterQuerySchema } from "@repo/validators";
import {
  SEARCH_PRODUCT_INCLUDE,
  type SearchableProductRecord,
} from "./search-sync.service";

export interface NormalizedSearchFilters {
  categories: string[];
  collections: string[];
  colorFamilies: string[];
  shades: string[];
  fabrics: string[];
  embroidery: string[];
  occasions: string[];
  styles: string[];
  motifs: string[];
  embellishmentLevels: string[];
  sizes: string[];
  customizationAvailable?: boolean;
  featured?: boolean;
  newArrival?: boolean;
  discounted?: boolean;
  minPricePaise?: number;
  maxPricePaise?: number;
  sort: "featured" | "relevance" | "newest" | "price_asc" | "price_desc" | "name_asc";
  page: number;
  pageSize: number;
}

function dedupeStrings(values: Array<string | undefined | null>): string[] {
  return Array.from(
    new Set(values.map((v) => (v ?? "").trim()).filter(Boolean))
  );
}

export function normalizeFilterParams(
  rawQuery: Record<string, unknown>
): { queryText: string; filters: NormalizedSearchFilters } {
  const parsed = productFilterQuerySchema.parse(rawQuery);
  const queryText = (parsed.search || parsed.q || "").trim();

  const categories = dedupeStrings([parsed.category, ...(parsed.categories ?? [])]);
  const collections = dedupeStrings([parsed.collection, ...(parsed.collections ?? [])]);
  const colorFamilies = dedupeStrings(parsed.colorFamilies ?? []);
  const shades = dedupeStrings([parsed.color, ...(parsed.shades ?? [])]);
  const fabrics = dedupeStrings([parsed.fabric, ...(parsed.fabrics ?? [])]);
  const embroidery = dedupeStrings([parsed.craft, ...(parsed.embroidery ?? [])]);
  const occasions = dedupeStrings([parsed.occasion, ...(parsed.occasions ?? [])]);
  const styles = dedupeStrings([parsed.style, ...(parsed.styles ?? [])]);
  const motifs = dedupeStrings([parsed.motif, ...(parsed.motifs ?? [])]);
  const embellishmentLevels = dedupeStrings([
    parsed.embellishment,
    ...(parsed.embellishmentLevels ?? []),
  ]);
  const sizes = dedupeStrings([parsed.size, ...(parsed.sizes ?? [])]);

  return {
    queryText,
    filters: {
      categories,
      collections,
      colorFamilies,
      shades,
      fabrics,
      embroidery,
      occasions,
      styles,
      motifs,
      embellishmentLevels,
      sizes,
      customizationAvailable: parsed.customizationAvailable,
      featured: parsed.featured,
      newArrival: parsed.newArrival,
      discounted: parsed.discounted,
      minPricePaise: parsed.minPricePaise,
      maxPricePaise: parsed.maxPricePaise,
      sort: parsed.sort,
      page: parsed.page,
      pageSize: parsed.pageSize,
    },
  };
}

function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0)
  );
  for (let i = 0; i <= m; i++) dp[i]![0] = i;
  for (let j = 0; j <= n; j++) dp[0]![j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i]![j] = Math.min(
        dp[i - 1]![j]! + 1,
        dp[i]![j - 1]! + 1,
        dp[i - 1]![j - 1]! + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i]![j] = Math.min(dp[i]![j]!, dp[i - 2]![j - 2]! + cost);
      }
    }
  }
  return dp[m]![n]!;
}

function normalizeWords(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function scoreFieldMatch(
  fieldRaw: string,
  rawQuery: string,
  tokens: string[],
  weight: number
): number {
  const field = normalizeWords(fieldRaw);
  if (!field) return 0;

  let score = 0;
  if (field === rawQuery) score += weight * 3.0;
  else if (field.startsWith(rawQuery)) score += weight * 2.1;
  else if (field.includes(rawQuery)) score += weight * 1.5;

  const words = field.split(/\s+/);
  let matchedTokens = 0;
  for (const token of tokens) {
    let bestTokenScore = 0;
    for (const w of words) {
      if (w === token) {
        bestTokenScore = Math.max(bestTokenScore, weight * 1.5);
      } else if (w.startsWith(token)) {
        bestTokenScore = Math.max(bestTokenScore, weight * 1.15);
      } else if (token.length >= 3 && w.includes(token)) {
        bestTokenScore = Math.max(bestTokenScore, weight * 0.85);
      } else if (token.length >= 4 && Math.abs(w.length - token.length) <= 2) {
        const dist = damerauLevenshtein(token, w);
        const maxDist = token.length >= 7 ? 2 : 1;
        if (dist <= maxDist) {
          bestTokenScore = Math.max(
            bestTokenScore,
            weight * (dist === 1 ? 0.78 : 0.52)
          );
        }
      }
    }
    if (bestTokenScore > 0) {
      matchedTokens++;
      score += bestTokenScore;
    }
  }

  if (tokens.length > 1 && matchedTokens === tokens.length) {
    score += weight * 1.35;
  }

  return score;
}

interface ProductNormalizedAttrs {
  colorFamily: string;
  primaryShade: string;
  primaryHex: string;
  secondaryShade: string | null;
  secondaryHex: string | null;
  isDualTone: boolean;
  isMulticolour: boolean;
  paletteTone: string;
  allShades: string[];
  allColorFamilies: string[];
  fabrics: string[];
  embroidery: string[];
  occasions: string[];
  styles: string[];
  motifs: string[];
  embellishmentLevel: string | null;
  sizes: string[];
  skus: string[];
  customizationAvailable: boolean;
  isNewArrival: boolean;
  hasDiscount: boolean;
}

function extractProductSearchMeta(
  p: SearchableProductRecord,
  colorDefsMap: Map<string, typeof BRIDAL_COLOR_TAXONOMY[number]>
): ProductNormalizedAttrs {
  const attrs = (p.attributes ?? {}) as Record<string, string>;
  const rawPrimaryColor = p.primaryShade || attrs.Color || "";
  const matchedDef =
    colorDefsMap.get(rawPrimaryColor.toLowerCase()) ??
    resolveColorDefinition(rawPrimaryColor);

  const primaryShade = p.primaryShade || attrs.Color || matchedDef.shadeName;
  const colorFamily = p.primaryColorFamily || matchedDef.colorFamily;
  const primaryHex = p.primaryColorHex || matchedDef.hexPrimary;
  const secondaryHex = p.secondaryColorHex ?? matchedDef.hexSecondary ?? null;
  const variantColors = p.variants
    .map((v) => ((v.attributes ?? {}) as Record<string, string>).Color || "")
    .filter(Boolean);
  const sizes = dedupeStrings(
    p.variants.map((v) => ((v.attributes ?? {}) as Record<string, string>).Size)
  );
  const skus = dedupeStrings(p.variants.map((v) => v.sku));

  const allShades = dedupeStrings([
    primaryShade,
    p.secondaryShade,
    ...variantColors,
  ]);
  const allColorFamilies = dedupeStrings([
    colorFamily,
    ...variantColors.map((c) => resolveColorDefinition(c).colorFamily),
  ]);

  const fabrics =
    p.fabrics && p.fabrics.length > 0
      ? p.fabrics
      : attrs.Fabric
        ? attrs.Fabric.split(/[,/&]/).map((s) => s.trim()).filter(Boolean)
        : [];
  const embroidery =
    p.embroideryTechniques && p.embroideryTechniques.length > 0
      ? p.embroideryTechniques
      : attrs.Craft
        ? attrs.Craft.split(/[,/&]/).map((s) => s.trim()).filter(Boolean)
        : [];

  return {
    colorFamily,
    primaryShade,
    primaryHex,
    secondaryShade: p.secondaryShade ?? null,
    secondaryHex,
    isDualTone: Boolean(p.isDualTone || matchedDef.isDualTone),
    isMulticolour: Boolean(p.isMulticolour || matchedDef.isMulticolour),
    paletteTone: p.paletteTone || matchedDef.paletteTone,
    allShades,
    allColorFamilies,
    fabrics,
    embroidery,
    occasions: p.occasions ?? [],
    styles: p.styles ?? [],
    motifs: p.motifs ?? [],
    embellishmentLevel: p.embellishmentLevel ?? null,
    sizes,
    skus,
    customizationAvailable: p.customizationAvailable ?? true,
    isNewArrival: Boolean(p.isNewArrival),
    hasDiscount: Boolean(
      p.originalPricePaise && p.originalPricePaise > p.basePricePaise
    ),
  };
}

function matchesMultiFilters(
  p: SearchableProductRecord,
  meta: ProductNormalizedAttrs,
  filters: NormalizedSearchFilters,
  effectiveMinPrice?: number,
  effectiveMaxPrice?: number,
  omitKey?: keyof NormalizedSearchFilters
): boolean {
  if (omitKey !== "categories" && filters.categories.length > 0) {
    if (!filters.categories.includes(p.category.slug)) return false;
  }
  if (omitKey !== "collections" && filters.collections.length > 0) {
    const colSlugs = p.collections.map((c) => c.collection.slug);
    if (!filters.collections.some((c) => colSlugs.includes(c))) return false;
  }
  if (omitKey !== "colorFamilies" && filters.colorFamilies.length > 0) {
    const targetLower = filters.colorFamilies.map((c) => c.toLowerCase());
    if (
      !meta.allColorFamilies.some((cf) => targetLower.includes(cf.toLowerCase()))
    ) {
      return false;
    }
  }
  if (omitKey !== "shades" && filters.shades.length > 0) {
    const targets = filters.shades.map((s) => s.toLowerCase());
    const matched = meta.allShades.some((s) =>
      targets.some((t) => s.toLowerCase() === t || s.toLowerCase().includes(t))
    );
    if (!matched) return false;
  }
  if (omitKey !== "fabrics" && filters.fabrics.length > 0) {
    const targets = filters.fabrics.map((f) => f.toLowerCase());
    if (
      !meta.fabrics.some((f) =>
        targets.some((t) => f.toLowerCase() === t || f.toLowerCase().includes(t))
      )
    ) {
      return false;
    }
  }
  if (omitKey !== "embroidery" && filters.embroidery.length > 0) {
    const targets = filters.embroidery.map((e) => e.toLowerCase());
    if (
      !meta.embroidery.some((e) =>
        targets.some((t) => e.toLowerCase() === t || e.toLowerCase().includes(t))
      )
    ) {
      return false;
    }
  }
  if (omitKey !== "occasions" && filters.occasions.length > 0) {
    const targets = filters.occasions.map((o) => o.toLowerCase());
    if (!meta.occasions.some((o) => targets.includes(o.toLowerCase()))) return false;
  }
  if (omitKey !== "styles" && filters.styles.length > 0) {
    const targets = filters.styles.map((s) => s.toLowerCase());
    if (!meta.styles.some((s) => targets.includes(s.toLowerCase()))) return false;
  }
  if (omitKey !== "motifs" && filters.motifs.length > 0) {
    const targets = filters.motifs.map((m) => m.toLowerCase());
    if (!meta.motifs.some((m) => targets.includes(m.toLowerCase()))) return false;
  }
  if (omitKey !== "embellishmentLevels" && filters.embellishmentLevels.length > 0) {
    const targets = filters.embellishmentLevels.map((l) => l.toLowerCase());
    if (
      !meta.embellishmentLevel ||
      !targets.includes(meta.embellishmentLevel.toLowerCase())
    ) {
      return false;
    }
  }
  if (omitKey !== "sizes" && filters.sizes.length > 0) {
    const targets = filters.sizes.map((s) => s.toLowerCase());
    if (!meta.sizes.some((s) => targets.includes(s.toLowerCase()))) return false;
  }
  if (omitKey !== "customizationAvailable" && filters.customizationAvailable !== undefined) {
    if (meta.customizationAvailable !== filters.customizationAvailable) return false;
  }
  if (omitKey !== "featured" && filters.featured !== undefined) {
    if (p.isFeatured !== filters.featured) return false;
  }
  if (omitKey !== "newArrival" && filters.newArrival !== undefined) {
    if (meta.isNewArrival !== filters.newArrival) return false;
  }
  if (omitKey !== "discounted" && filters.discounted !== undefined) {
    if (meta.hasDiscount !== filters.discounted) return false;
  }
  if (effectiveMinPrice !== undefined && p.basePricePaise < effectiveMinPrice) {
    return false;
  }
  if (effectiveMaxPrice !== undefined && p.basePricePaise > effectiveMaxPrice) {
    return false;
  }
  return true;
}

function buildWeightedRelatedClusters(
  parsedIntent: ParsedBridalIntent,
  rules: BridalSynonymSeedEntry[]
): WeightedRelatedCluster[] {
  const clusters: WeightedRelatedCluster[] = [];
  const requestedLower = parsedIntent.extractedShades.map((s) => s.toLowerCase());
  const rawTokens = parsedIntent.normalizedQuery.split(/\s+/);

  for (const rule of rules) {
    if (rule.ruleType !== "RELATED_WEIGHTED") continue;
    const ruleLower = rule.terms.map((t) => t.toLowerCase());
    const triggered = ruleLower.some(
      (t) =>
        requestedLower.includes(t) ||
        rawTokens.some((tok) => t === tok)
    );
    if (triggered) {
      clusters.push({
        matchedShades: rule.terms,
        boostWeight: rule.boostWeight,
      });
    }
  }
  return clusters;
}

export function scoreBridalProductRelevance(
  product: SearchableProductRecord,
  meta: ProductNormalizedAttrs,
  parsedIntent: ParsedBridalIntent,
  relatedClusters: WeightedRelatedCluster[]
): { score: number; matchedFields: string[] } {
  const q = parsedIntent.normalizedQuery;
  if (!q) {
    return {
      score: 1 + (product.isFeatured ? 0.2 : 0),
      matchedFields: [],
    };
  }

  const matchedFields: string[] = [];
  const tokens = q.split(/\s+/).filter(Boolean);
  const queryTokens =
    parsedIntent.residualTokens.length > 0 && parsedIntent.highlights.length > 0
      ? parsedIntent.residualTokens
      : tokens;

  let score = 0;

  // 1. Exact SKU & Exact Product Name
  if (parsedIntent.extractedSku) {
    const targetSku = parsedIntent.extractedSku.toLowerCase();
    if (meta.skus.some((s) => s.toLowerCase().includes(targetSku))) {
      score += 320;
      matchedFields.push("sku");
    }
  } else if (meta.skus.some((s) => s.toLowerCase() === q)) {
    score += 320;
    matchedFields.push("sku");
  }

  const nameLower = product.name.toLowerCase();
  if (nameLower === q) {
    score += 260;
    matchedFields.push("exactName");
  } else if (nameLower.includes(q)) {
    score += 140;
    matchedFields.push("namePhrase");
  }

  // 2. Multi-field weighted lexical + typo-tolerant match
  const nameScore = scoreFieldMatch(product.name, q, tokens, 14);
  if (nameScore > 0) {
    score += nameScore;
    matchedFields.push("name");
  }

  const catScore = scoreFieldMatch(product.category.name, q, tokens, 10);
  if (catScore > 0) {
    score += catScore;
    matchedFields.push("category");
  }

  const colNames = product.collections.map((c) => c.collection.name).join(" ");
  const colScore = scoreFieldMatch(colNames, q, tokens, 6);
  if (colScore > 0) {
    score += colScore;
    matchedFields.push("collection");
  }

  const shortScore = scoreFieldMatch(product.shortDescription, q, queryTokens, 4.5);
  if (shortScore > 0) {
    score += shortScore;
    matchedFields.push("shortDescription");
  }

  const fullScore = scoreFieldMatch(product.fullDescription, q, queryTokens, 2.2);
  if (fullScore > 0) {
    score += fullScore;
    matchedFields.push("fullDescription");
  }

  // 3. Natural-language structured attribute matching (High signal for descriptive queries)
  let attrMatchedCount = 0;
  let totalIntentSignals = 0;

  if (parsedIntent.extractedCategorySlugs.length > 0) {
    totalIntentSignals++;
    if (parsedIntent.extractedCategorySlugs.includes(product.category.slug)) {
      score += 85;
      attrMatchedCount++;
      matchedFields.push("categoryIntent");
    }
  }

  if (parsedIntent.extractedShades.length > 0) {
    totalIntentSignals++;
    const exactPrimary = parsedIntent.extractedShades.some(
      (s) => s.toLowerCase() === meta.primaryShade.toLowerCase()
    );
    const anyShadeMatch = parsedIntent.extractedShades.some((s) =>
      meta.allShades.some((ms) => ms.toLowerCase().includes(s.toLowerCase()))
    );
    if (exactPrimary) {
      score += 105;
      attrMatchedCount++;
      matchedFields.push("exactPrimaryShade");
    } else if (anyShadeMatch) {
      score += 75;
      attrMatchedCount++;
      matchedFields.push("variantShade");
    }
  }

  if (parsedIntent.extractedColorFamilies.length > 0) {
    totalIntentSignals++;
    const hitFamily = parsedIntent.extractedColorFamilies.some((cf) =>
      meta.allColorFamilies.some((mf) => mf.toLowerCase() === cf.toLowerCase())
    );
    if (hitFamily) {
      score += 55;
      attrMatchedCount++;
      matchedFields.push("colorFamily");
    } else {
      // Check weighted related shade clusters (lower boost so exact family beats related shade)
      for (const cl of relatedClusters) {
        if (
          cl.matchedShades.some((term) =>
            meta.allShades.some((s) => s.toLowerCase().includes(term.toLowerCase()))
          )
        ) {
          score += 36 * cl.boostWeight;
          matchedFields.push("relatedShadeCluster");
          break;
        }
      }
    }
  }

  if (parsedIntent.extractedFabrics.length > 0) {
    totalIntentSignals++;
    const hitFabric = parsedIntent.extractedFabrics.some((f) =>
      meta.fabrics.some(
        (mf) => mf.toLowerCase() === f.toLowerCase() || mf.toLowerCase().includes(f.toLowerCase())
      )
    );
    if (hitFabric) {
      score += 78;
      attrMatchedCount++;
      matchedFields.push("fabric");
    }
  }

  if (parsedIntent.extractedEmbroidery.length > 0) {
    totalIntentSignals++;
    const hitCraft = parsedIntent.extractedEmbroidery.some((e) =>
      meta.embroidery.some(
        (me) => me.toLowerCase() === e.toLowerCase() || me.toLowerCase().includes(e.toLowerCase())
      )
    );
    if (hitCraft) {
      score += 78;
      attrMatchedCount++;
      matchedFields.push("embroidery");
    }
  }

  if (parsedIntent.extractedOccasions.length > 0) {
    totalIntentSignals++;
    const hitOcc = parsedIntent.extractedOccasions.some((o) =>
      meta.occasions.some((mo) => mo.toLowerCase() === o.toLowerCase())
    );
    if (hitOcc) {
      score += 60;
      attrMatchedCount++;
      matchedFields.push("occasion");
    }
  }

  if (parsedIntent.extractedStyles.length > 0) {
    totalIntentSignals++;
    const hitStyle = parsedIntent.extractedStyles.some((s) =>
      meta.styles.some((ms) => ms.toLowerCase() === s.toLowerCase())
    );
    if (hitStyle) {
      score += 55;
      attrMatchedCount++;
      matchedFields.push("style");
    }
  }

  if (parsedIntent.extractedMotifs.length > 0) {
    totalIntentSignals++;
    const hitMotif = parsedIntent.extractedMotifs.some((m) =>
      meta.motifs.some((mm) => mm.toLowerCase() === m.toLowerCase())
    );
    if (hitMotif) {
      score += 48;
      attrMatchedCount++;
      matchedFields.push("motif");
    }
  }

  if (parsedIntent.extractedEmbellishmentLevels.length > 0) {
    totalIntentSignals++;
    if (
      meta.embellishmentLevel &&
      parsedIntent.extractedEmbellishmentLevels.some(
        (l) => l.toLowerCase() === meta.embellishmentLevel!.toLowerCase()
      )
    ) {
      score += 48;
      attrMatchedCount++;
      matchedFields.push("embellishmentLevel");
    }
  }

  if (parsedIntent.extractedPaletteTones.length > 0) {
    totalIntentSignals++;
    if (
      parsedIntent.extractedPaletteTones.some(
        (t) => t.toLowerCase() === meta.paletteTone.toLowerCase()
      )
    ) {
      score += 45;
      attrMatchedCount++;
      matchedFields.push("paletteTone");
    }
  }

  // Reward satisfying multiple extracted bridal intent dimensions together
  if (totalIntentSignals >= 2 && attrMatchedCount === totalIntentSignals) {
    score += 75;
    matchedFields.push("allIntentSignals");
  }

  // Variant attributes & SKU lexical match
  const variantText = product.variants
    .map(
      (v) =>
        `${v.name} ${v.sku ?? ""} ${Object.values(
          (v.attributes ?? {}) as Record<string, string>
        ).join(" ")}`
    )
    .join(" ");
  score += scoreFieldMatch(variantText, q, tokens, 4);

  // If price filter is the ONLY signal (e.g. query was just "under 50000"), keep valid products matching!
  if (
    score === 0 &&
    queryTokens.length === 0 &&
    (parsedIntent.minPricePaise !== undefined || parsedIntent.maxPricePaise !== undefined)
  ) {
    score = 10;
    matchedFields.push("priceOnly");
  }

  if (score <= 0) {
    return { score: 0, matchedFields: [] };
  }

  // Subtle tie-breaker boost for featured & popular products without overriding relevance
  const tieBreaker =
    (product.isFeatured ? 0.8 : 0) +
    Math.min(1.5, Math.log1p(product.searchPopularityScore ?? 0) * 0.25);

  return {
    score: score + tieBreaker,
    matchedFields,
  };
}

function suggestSpellingCorrection(
  rawQuery: string,
  vocabulary: string[]
): string | null {
  const normalized = normalizeWords(rawQuery);
  if (!normalized || vocabulary.length === 0) return null;
  const tokens = normalized.split(/\s+/).filter(Boolean);
  let changed = false;

  const corrected = tokens.map((token) => {
    if (token.length < 4) return token;
    if (vocabulary.includes(token)) return token;
    let bestWord = token;
    let bestDist = token.length >= 7 ? 2 : 1;
    for (const cand of vocabulary) {
      if (Math.abs(cand.length - token.length) > 2) continue;
      const d = damerauLevenshtein(token, cand);
      if (d <= bestDist) {
        bestDist = d;
        bestWord = cand;
      }
    }
    if (bestWord !== token) changed = true;
    return bestWord;
  });

  if (!changed) return null;
  const out = corrected.join(" ");
  return out !== normalized ? out : null;
}

function buildFacetsFromCatalog(
  entries: Array<{ product: SearchableProductRecord; meta: ProductNormalizedAttrs }>,
  filters: NormalizedSearchFilters,
  effectiveMinPrice: number | undefined,
  effectiveMaxPrice: number | undefined,
  colorDefsMap: Map<string, typeof BRIDAL_COLOR_TAXONOMY[number]>
): SearchFacetsSummary {
  const categoryMap = new Map<string, FacetBucket>();
  const collectionMap = new Map<string, FacetBucket>();
  const familyMap = new Map<string, number>();
  const shadeMap = new Map<string, ColorSwatchFacet>();
  const fabricMap = new Map<string, number>();
  const embroideryMap = new Map<string, number>();
  const occasionMap = new Map<string, number>();
  const styleMap = new Map<string, number>();
  const motifMap = new Map<string, number>();
  const embellishmentMap = new Map<string, number>();
  const sizeMap = new Map<string, number>();
  let customYes = 0;
  let customNo = 0;
  let featuredCount = 0;
  let newArrivalsCount = 0;
  let discountedCount = 0;
  let under50k = 0;
  let mid50to100k = 0;
  let above100k = 0;
  let minPricePaise = 0;
  let maxPricePaise = 0;

  // Dynamic OR-within, AND-across facet counting!
  for (const { product, meta } of entries) {
    if (matchesMultiFilters(product, meta, filters, effectiveMinPrice, effectiveMaxPrice, "categories")) {
      const prev = categoryMap.get(product.category.slug);
      categoryMap.set(product.category.slug, {
        value: product.category.slug,
        slug: product.category.slug,
        label: product.category.name,
        count: (prev?.count ?? 0) + 1,
      });
    }

    if (matchesMultiFilters(product, meta, filters, effectiveMinPrice, effectiveMaxPrice, "collections")) {
      for (const pc of product.collections) {
        const prev = collectionMap.get(pc.collection.slug);
        collectionMap.set(pc.collection.slug, {
          value: pc.collection.slug,
          slug: pc.collection.slug,
          label: pc.collection.name,
          count: (prev?.count ?? 0) + 1,
        });
      }
    }

    if (matchesMultiFilters(product, meta, filters, effectiveMinPrice, effectiveMaxPrice, "colorFamilies")) {
      for (const cf of meta.allColorFamilies) {
        familyMap.set(cf, (familyMap.get(cf) ?? 0) + 1);
      }
    }

    if (matchesMultiFilters(product, meta, filters, effectiveMinPrice, effectiveMaxPrice, "shades")) {
      const key = meta.primaryShade;
      const existing = shadeMap.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        const def =
          colorDefsMap.get(key.toLowerCase()) ?? resolveColorDefinition(key);
        shadeMap.set(key, {
          shadeName: key,
          slug: slugify(key),
          colorFamily: meta.colorFamily,
          hexPrimary: meta.primaryHex || def.hexPrimary,
          hexSecondary: meta.secondaryHex ?? def.hexSecondary ?? null,
          isDualTone: meta.isDualTone || def.isDualTone,
          isMetallic: def.isMetallic,
          isMulticolour: meta.isMulticolour || def.isMulticolour,
          paletteTone: meta.paletteTone,
          count: 1,
        });
      }
    }

    if (matchesMultiFilters(product, meta, filters, effectiveMinPrice, effectiveMaxPrice, "fabrics")) {
      for (const f of meta.fabrics) {
        fabricMap.set(f, (fabricMap.get(f) ?? 0) + 1);
      }
    }

    if (matchesMultiFilters(product, meta, filters, effectiveMinPrice, effectiveMaxPrice, "embroidery")) {
      for (const e of meta.embroidery) {
        embroideryMap.set(e, (embroideryMap.get(e) ?? 0) + 1);
      }
    }

    if (matchesMultiFilters(product, meta, filters, effectiveMinPrice, effectiveMaxPrice, "occasions")) {
      for (const o of meta.occasions) {
        occasionMap.set(o, (occasionMap.get(o) ?? 0) + 1);
      }
    }

    if (matchesMultiFilters(product, meta, filters, effectiveMinPrice, effectiveMaxPrice, "styles")) {
      for (const s of meta.styles) {
        styleMap.set(s, (styleMap.get(s) ?? 0) + 1);
      }
    }

    if (matchesMultiFilters(product, meta, filters, effectiveMinPrice, effectiveMaxPrice, "motifs")) {
      for (const m of meta.motifs) {
        motifMap.set(m, (motifMap.get(m) ?? 0) + 1);
      }
    }

    if (matchesMultiFilters(product, meta, filters, effectiveMinPrice, effectiveMaxPrice, "embellishmentLevels")) {
      if (meta.embellishmentLevel) {
        embellishmentMap.set(
          meta.embellishmentLevel,
          (embellishmentMap.get(meta.embellishmentLevel) ?? 0) + 1
        );
      }
    }

    if (matchesMultiFilters(product, meta, filters, effectiveMinPrice, effectiveMaxPrice, "sizes")) {
      for (const s of meta.sizes) {
        sizeMap.set(s, (sizeMap.get(s) ?? 0) + 1);
      }
    }

    if (matchesMultiFilters(product, meta, filters, effectiveMinPrice, effectiveMaxPrice)) {
      if (meta.customizationAvailable) customYes++;
      else customNo++;
      if (product.isFeatured) featuredCount++;
      if (meta.isNewArrival) newArrivalsCount++;
      if (meta.hasDiscount) discountedCount++;

      if (minPricePaise === 0 || product.basePricePaise < minPricePaise) {
        minPricePaise = product.basePricePaise;
      }
      if (product.basePricePaise > maxPricePaise) {
        maxPricePaise = product.basePricePaise;
      }
    }

    if (matchesMultiFilters(product, meta, filters, undefined, undefined)) {
      if (product.basePricePaise < 5000000) under50k++;
      else if (product.basePricePaise <= 10000000) mid50to100k++;
      else above100k++;
    }
  }

  const toBuckets = (m: Map<string, number>): FacetBucket[] =>
    Array.from(m.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([value, count]) => ({ value, label: value, count }));

  return {
    categories: Array.from(categoryMap.values()).sort(
      (a, b) => b.count - a.count || a.label.localeCompare(b.label)
    ),
    collections: Array.from(collectionMap.values()).sort(
      (a, b) => b.count - a.count || a.label.localeCompare(b.label)
    ),
    colorFamilies: toBuckets(familyMap),
    shades: Array.from(shadeMap.values()).sort(
      (a, b) => b.count - a.count || a.shadeName.localeCompare(b.shadeName)
    ),
    fabrics: toBuckets(fabricMap),
    embroidery: toBuckets(embroideryMap),
    occasions: toBuckets(occasionMap),
    styles: toBuckets(styleMap),
    motifs: toBuckets(motifMap),
    embellishmentLevels: toBuckets(embellishmentMap),
    sizes: toBuckets(sizeMap),
    customizationOptions: [
      { value: "true", label: "Bespoke Sizing Available", count: customYes },
      ...(customNo > 0 ? [{ value: "false", label: "Ready Standard Only", count: customNo }] : []),
    ],
    priceRanges: [
      { key: "under_50k", label: "Under ₹50,000", maxPaise: 5000000, count: under50k },
      {
        key: "50k_to_100k",
        label: "₹50,000 – ₹1,00,000",
        minPaise: 5000000,
        maxPaise: 10000000,
        count: mid50to100k,
      },
      { key: "above_100k", label: "Above ₹1,00,000", minPaise: 10000000, count: above100k },
    ],
    featuredCount,
    newArrivalsCount,
    discountedCount,
    minPricePaise,
    maxPricePaise,
  };
}

async function loadRuntimeColorAndSynonymTables() {
  const safeCall = <T>(promise: Promise<T> | undefined, fallback: T): Promise<T> =>
    promise ? Promise.resolve(promise).catch(() => fallback) : Promise.resolve(fallback);

  const [colorRows, synonymRows] = await Promise.all([
    safeCall(
      prisma.searchColorDefinition?.findMany?.({
        where: { isActive: true },
        orderBy: { displayOrder: "asc" },
      }),
      []
    ),
    safeCall(
      prisma.searchSynonymRule?.findMany?.({ where: { isActive: true } }),
      []
    ),
  ]);

  const colorDefsMap = new Map<string, typeof BRIDAL_COLOR_TAXONOMY[number]>();
  for (const def of BRIDAL_COLOR_TAXONOMY) {
    colorDefsMap.set(def.shadeName.toLowerCase(), def);
  }
  for (const row of colorRows ?? []) {
    colorDefsMap.set(row.shadeName.toLowerCase(), {
      shadeName: row.shadeName,
      slug: row.slug,
      colorFamily: row.colorFamily,
      hexPrimary: row.hexPrimary,
      hexSecondary: row.hexSecondary,
      isDualTone: row.isDualTone,
      isMetallic: row.isMetallic,
      isMulticolour: row.isMulticolour,
      paletteTone: (row.paletteTone as typeof BRIDAL_COLOR_TAXONOMY[number]["paletteTone"]) || "Jewel-Tone",
      aliases: row.aliases,
      displayOrder: row.displayOrder,
    });
  }

  const runtimeSynonyms: BridalSynonymSeedEntry[] =
    synonymRows && synonymRows.length > 0
      ? synonymRows.map((s) => ({
          groupKey: s.groupKey,
          label: s.label,
          terms: s.terms,
          ruleType: s.ruleType === "RELATED_WEIGHTED" ? "RELATED_WEIGHTED" : "EQUIVALENT",
          boostWeight: s.boostWeight,
          notes: s.notes,
        }))
      : DEFAULT_BRIDAL_SYNONYM_RULES;

  return { colorDefsMap, runtimeSynonyms };
}

async function queryPostgresFtsBoosts(queryText: string): Promise<Map<string, number>> {
  const boosts = new Map<string, number>();
  const trimmed = queryText.trim();
  if (!trimmed || typeof prisma.$queryRaw !== "function") {
    return boosts;
  }

  try {
    const rows = await prisma.$queryRaw<Array<{ id: string; fts_score: number }>>`
      SELECT
        p.id,
        (
          COALESCE(
            ts_rank_cd(
              yashi_product_fts_doc(
                p."name",
                p."slug",
                p."shortDescription",
                p."fullDescription",
                p."primaryShade",
                p."primaryColorFamily",
                p."silhouette",
                p."fabrics",
                p."embroideryTechniques",
                p."occasions",
                p."styles",
                p."motifs"
              ),
              websearch_to_tsquery('simple', ${trimmed})
            ),
            0
          ) * 60.0
          + GREATEST(
            COALESCE(similarity(p."name", ${trimmed}), 0),
            COALESCE(similarity(COALESCE(p."primaryShade", ''), ${trimmed}), 0)
          ) * 35.0
        ) AS fts_score
      FROM "Product" p
      WHERE p."isActive" = true
        AND p."isArchived" = false
        AND (
          yashi_product_fts_doc(
            p."name",
            p."slug",
            p."shortDescription",
            p."fullDescription",
            p."primaryShade",
            p."primaryColorFamily",
            p."silhouette",
            p."fabrics",
            p."embroideryTechniques",
            p."occasions",
            p."styles",
            p."motifs"
          ) @@ websearch_to_tsquery('simple', ${trimmed})
          OR p."name" % ${trimmed}
          OR COALESCE(p."primaryShade", '') % ${trimmed}
        )
      ORDER BY fts_score DESC
      LIMIT 120
    `;
    for (const r of rows) {
      if (r?.id && Number.isFinite(Number(r.fts_score))) {
        boosts.set(r.id, Number(r.fts_score));
      }
    }
  } catch {
    // Graceful no-op in mocked test environments or if pg_trgm/FTS function is absent
  }
  return boosts;
}

export async function discoverProducts(
  rawQuery: Record<string, unknown>,
  overrideEsClient?: Client | null
): Promise<SearchDiscoveryResult<SearchableProductRecord>> {
  const t0 = Date.now();
  const { queryText, filters } = normalizeFilterParams(rawQuery);
  const { colorDefsMap, runtimeSynonyms } = await loadRuntimeColorAndSynonymTables();
  const parsedIntent = parseBridalSearchQuery(queryText, runtimeSynonyms);
  const relatedClusters = buildWeightedRelatedClusters(parsedIntent, runtimeSynonyms);

  const effectiveMinPrice = filters.minPricePaise ?? parsedIntent.minPricePaise;
  const effectiveMaxPrice = filters.maxPricePaise ?? parsedIntent.maxPricePaise;

  // Attempt primary Elasticsearch query if configured & reachable; otherwise use zero-cost PostgreSQL FTS + pg_trgm
  const esClient =
    overrideEsClient !== undefined
      ? overrideEsClient
      : isElasticsearchConfigured()
        ? getSharedElasticsearchClient()
        : null;

  let esHitsIds: string[] | null = null;
  let esTotal: number | null = null;
  let usedEngine: SearchEngineMode = "postgres_fallback";

  if (esClient) {
    try {
      const esReq = buildElasticsearchSearchRequest({
        queryText,
        parsedIntent,
        filters: {
          categories: filters.categories,
          collections: filters.collections,
          colorFamilies: filters.colorFamilies,
          shades: filters.shades,
          fabrics: filters.fabrics,
          embroidery: filters.embroidery,
          occasions: filters.occasions,
          styles: filters.styles,
          motifs: filters.motifs,
          embellishmentLevels: filters.embellishmentLevels,
          sizes: filters.sizes,
          customizationAvailable: filters.customizationAvailable,
          featured: filters.featured,
          newArrival: filters.newArrival,
          discounted: filters.discounted,
          minPricePaise: effectiveMinPrice,
          maxPricePaise: effectiveMaxPrice,
        } satisfies EsProductFilterInput,
        relatedShadeClusters: relatedClusters,
        sort: filters.sort,
        page: filters.page,
        pageSize: filters.pageSize,
      });

      const esRes = await esClient.search({
        ...esReq,
        index: getElasticsearchAliasName(),
      });
      const hits = esRes.hits.hits ?? [];
      esHitsIds = hits
        .map((h) => h._id)
        .filter((id): id is string => Boolean(id));
      esTotal =
        typeof esRes.hits.total === "number"
          ? esRes.hits.total
          : esRes.hits.total?.value ?? hits.length;
      usedEngine = "elasticsearch";
    } catch {
      // Automatic fallback to PostgreSQL pg_trgm/FTS when Elasticsearch is unreachable or degraded
      esHitsIds = null;
      usedEngine = "postgres_fallback";
    }
  }

  // Load active catalog candidates + Postgres GIN FTS/pg_trgm rank signals in parallel
  const [allActiveProducts, activeCategories, pgFtsBoosts] = await Promise.all([
    prisma.product.findMany({
      where: {
        isActive: true,
        isArchived: false,
        category: { isActive: true, isArchived: false },
      },
      include: SEARCH_PRODUCT_INCLUDE,
      orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
    }),
    prisma.category?.findMany
      ? Promise.resolve(
          prisma.category.findMany({
            where: { isActive: true, isArchived: false },
            orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
            select: {
              id: true,
              name: true,
              slug: true,
              _count: { select: { products: { where: { isActive: true, isArchived: false } } } },
            },
          })
        ).catch(() => [])
      : Promise.resolve([]),
    usedEngine === "postgres_fallback" && queryText
      ? queryPostgresFtsBoosts(queryText)
      : Promise.resolve(new Map<string, number>()),
  ]);

  const enrichedAll = allActiveProducts.map((product) => ({
    product,
    meta: extractProductSearchMeta(product, colorDefsMap),
  }));

  let pagedItems: SearchableProductRecord[];
  let total: number;

  // Score products cleanly for text/NLP search + PostgreSQL GIN FTS/pg_trgm signals
  const queryScoredEntries = queryText
    ? enrichedAll
        .map((entry) => {
          const scored = scoreBridalProductRelevance(
            entry.product,
            entry.meta,
            parsedIntent,
            relatedClusters
          );
          const ftsBoost = pgFtsBoosts.get(entry.product.id) ?? 0;
          return { ...entry, score: scored.score + ftsBoost };
        })
        .filter((entry) => entry.score > 0)
    : enrichedAll.map((entry) => ({
        ...entry,
        score: entry.product.isFeatured ? 1.2 : 1.0,
      }));

  if (usedEngine === "elasticsearch" && esHitsIds) {
    const byId = new Map(enrichedAll.map((e) => [e.product.id, e.product]));
    pagedItems = esHitsIds
      .map((id) => byId.get(id))
      .filter((p): p is SearchableProductRecord => Boolean(p));
    total = esTotal ?? pagedItems.length;
  } else {
    const filtered = queryScoredEntries.filter((entry) =>
      matchesMultiFilters(
        entry.product,
        entry.meta,
        filters,
        effectiveMinPrice,
        effectiveMaxPrice
      )
    );

    if (filters.sort === "price_asc") {
      filtered.sort(
        (a, b) =>
          a.product.basePricePaise - b.product.basePricePaise ||
          b.product.createdAt.getTime() - a.product.createdAt.getTime()
      );
    } else if (filters.sort === "price_desc") {
      filtered.sort(
        (a, b) =>
          b.product.basePricePaise - a.product.basePricePaise ||
          b.product.createdAt.getTime() - a.product.createdAt.getTime()
      );
    } else if (filters.sort === "name_asc") {
      filtered.sort((a, b) => a.product.name.localeCompare(b.product.name));
    } else if (filters.sort === "newest") {
      filtered.sort(
        (a, b) => b.product.createdAt.getTime() - a.product.createdAt.getTime()
      );
    } else if (filters.sort === "relevance" && queryText) {
      filtered.sort((a, b) => b.score - a.score);
    } else if (queryText) {
      filtered.sort((a, b) => b.score - a.score);
    } else {
      filtered.sort((a, b) => {
        if (a.product.isFeatured !== b.product.isFeatured) {
          return a.product.isFeatured ? -1 : 1;
        }
        return b.product.createdAt.getTime() - a.product.createdAt.getTime();
      });
    }

    total = filtered.length;
    const start = (filters.page - 1) * filters.pageSize;
    pagedItems = filtered
      .slice(start, start + filters.pageSize)
      .map((entry) => entry.product);
  }

  // Build spelling vocabulary for helpful "Did you mean?" suggestions on 0-hit searches
  let didYouMean: string | null = null;
  if (queryText && total === 0) {
    const vocab = new Set<string>();
    for (const entry of enrichedAll) {
      for (const word of normalizeWords(entry.product.name).split(/\s+/)) {
        if (word.length >= 4) vocab.add(word);
      }
      for (const f of entry.meta.fabrics) {
        for (const w of normalizeWords(f).split(/\s+/)) if (w.length >= 4) vocab.add(w);
      }
      for (const cr of entry.meta.embroidery) {
        for (const w of normalizeWords(cr).split(/\s+/)) if (w.length >= 4) vocab.add(w);
      }
      for (const sh of entry.meta.allShades) {
        for (const w of normalizeWords(sh).split(/\s+/)) if (w.length >= 4) vocab.add(w);
      }
    }
    for (const cat of activeCategories) {
      for (const w of normalizeWords(cat.name).split(/\s+/)) if (w.length >= 4) vocab.add(w);
    }
    didYouMean = suggestSpellingCorrection(queryText, Array.from(vocab));
  }

  const facets = buildFacetsFromCatalog(
    queryText ? queryScoredEntries : enrichedAll,
    filters,
    effectiveMinPrice,
    effectiveMaxPrice,
    colorDefsMap
  );

  const relatedCategories = (activeCategories ?? [])
    .slice(0, 6)
    .map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      productCount: c._count?.products ?? 0,
    }));

  return {
    items: pagedItems,
    total,
    page: filters.page,
    pageSize: filters.pageSize,
    totalPages: Math.max(1, Math.ceil(total / filters.pageSize)),
    engine: usedEngine,
    latencyMs: Date.now() - t0,
    parsedIntent,
    didYouMean,
    relatedCategories,
    facets,
  };
}

export async function searchCatalogueAutocompleteEnhanced(
  rawQuery: string,
  overrideEsClient?: Client | null
): Promise<SearchAutocompleteResult> {
  const t0 = Date.now();
  const q = rawQuery.trim();
  const normalizedQuery = normalizeBridalQueryText(q);
  const tokens = normalizedQuery ? normalizedQuery.split(/\s+/).filter(Boolean) : [];

  const [discovery, allCategories, allCollections, popularRows] = await Promise.all([
    discoverProducts({ q, page: 1, pageSize: 6, sort: q ? "relevance" : "featured" }, overrideEsClient),
    prisma.category.findMany({
      where: { isActive: true, isArchived: false },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        slug: true,
        _count: { select: { products: { where: { isActive: true, isArchived: false } } } },
      },
    }),
    prisma.collection.findMany({
      where: { isActive: true, isArchived: false },
      orderBy: [{ isFeatured: "desc" }, { displayOrder: "asc" }],
      select: { id: true, name: true, slug: true },
    }),
    prisma.analyticsEvent?.groupBy
      ? Promise.resolve(
          prisma.analyticsEvent.groupBy({
            by: ["searchQuery"],
            where: {
              eventType: "SEARCH",
              searchQuery: { not: null },
            },
            _count: { searchQuery: true },
            orderBy: { _count: { searchQuery: "desc" } },
            take: 6,
          })
        ).catch(() => [])
      : Promise.resolve([]),
  ]);

  const categories =
    tokens.length === 0
      ? allCategories.slice(0, 6)
      : allCategories
          .map((c) => ({ c, score: scoreFieldMatch(c.name, normalizedQuery, tokens, 10) }))
          .filter((x) => x.score > 0)
          .sort((a, b) => b.score - a.score)
          .slice(0, 5)
          .map((x) => x.c);

  const collections =
    tokens.length === 0
      ? allCollections.slice(0, 4)
      : allCollections
          .map((c) => ({ c, score: scoreFieldMatch(c.name, normalizedQuery, tokens, 10) }))
          .filter((x) => x.score > 0)
          .sort((a, b) => b.score - a.score)
          .slice(0, 4)
          .map((x) => x.c);

  const products = discovery.items.map((p) => {
    const attrs = (p.attributes ?? {}) as Record<string, string>;
    const stillImg =
      p.images.find((m) => !isVideoMedia(m.secureUrl, m.format)) ?? p.images[0];
    const resolved = resolveColorDefinition(p.primaryShade || attrs.Color);
    return {
      id: p.id,
      slug: p.slug,
      name: p.name,
      categoryName: p.category.name,
      basePricePaise: p.basePricePaise,
      originalPricePaise: p.originalPricePaise ?? null,
      primaryShade: p.primaryShade || attrs.Color || resolved.shadeName,
      primaryColorHex: p.primaryColorHex || resolved.hexPrimary,
      secondaryColorHex: p.secondaryColorHex ?? resolved.hexSecondary ?? null,
      isDualTone: Boolean(p.isDualTone || resolved.isDualTone),
      isMulticolour: Boolean(p.isMulticolour || resolved.isMulticolour),
      imageUrl: stillImg?.secureUrl ?? "/images/hero-bridal-atelier.svg",
    };
  });

  const attributes: SearchAutocompleteResult["attributes"] = [
    ...discovery.facets.shades.slice(0, 3).map((s) => ({
      label: s.shadeName,
      facet: "color" as const,
    })),
    ...discovery.facets.fabrics.slice(0, 3).map((f) => ({
      label: f.label,
      facet: "fabric" as const,
    })),
    ...discovery.facets.embroidery.slice(0, 3).map((c) => ({
      label: c.label,
      facet: "craft" as const,
    })),
  ].slice(0, 7);

  const popularSearches = (popularRows ?? [])
    .filter((r) => Boolean(r.searchQuery))
    .map((r) => ({
      query: r.searchQuery!,
      count: r._count?.searchQuery ?? 1,
    }));

  return {
    query: q,
    engine: discovery.engine,
    latencyMs: Date.now() - t0,
    didYouMean: discovery.didYouMean,
    parsedIntent: discovery.parsedIntent,
    categories: categories.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      productCount: c._count.products,
    })),
    collections: collections.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
    })),
    attributes,
    suggestedShades: discovery.facets.shades.slice(0, 10),
    suggestedFabrics: discovery.facets.fabrics.slice(0, 6),
    suggestedCrafts: discovery.facets.embroidery.slice(0, 6),
    popularSearches,
    products,
  };
}

export async function debugSearchRelevance(
  rawQuery: string,
  overrideEsClient?: Client | null
): Promise<{
  query: string;
  engine: SearchEngineMode;
  latencyMs: number;
  parsedIntent: ParsedBridalIntent;
  didYouMean: string | null;
  totalHits: number;
  hits: SearchRelevanceHitDebug[];
}> {
  const t0 = Date.now();
  const q = rawQuery.trim();
  const { colorDefsMap, runtimeSynonyms } = await loadRuntimeColorAndSynonymTables();
  const parsedIntent = parseBridalSearchQuery(q, runtimeSynonyms);
  const relatedClusters = buildWeightedRelatedClusters(parsedIntent, runtimeSynonyms);
  const discovery = await discoverProducts(
    { q, page: 1, pageSize: 15, sort: "relevance" },
    overrideEsClient
  );

  const hits: SearchRelevanceHitDebug[] = discovery.items.map((p) => {
    const meta = extractProductSearchMeta(p, colorDefsMap);
    const scored = scoreBridalProductRelevance(p, meta, parsedIntent, relatedClusters);
    return {
      productId: p.id,
      slug: p.slug,
      name: p.name,
      categoryName: p.category.name,
      primaryShade: meta.primaryShade,
      basePricePaise: p.basePricePaise,
      score: Number(scored.score.toFixed(2)),
      matchedFields: scored.matchedFields,
    };
  });

  return {
    query: q,
    engine: discovery.engine,
    latencyMs: Date.now() - t0,
    parsedIntent,
    didYouMean: discovery.didYouMean,
    totalHits: discovery.total,
    hits,
  };
}
