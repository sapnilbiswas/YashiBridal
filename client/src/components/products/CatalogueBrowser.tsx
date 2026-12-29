"use client";

import React, { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Check, ChevronDown, Search, SlidersHorizontal, Sparkles, X } from "lucide-react";
import type {
  FacetBucket,
  ParsedBridalIntent,
  SearchFacetsSummary,
} from "@repo/types";
import { formatINR } from "@repo/utils";
import { ProductCard, type ProductCardData } from "./ProductCard";
import { VisualColorFilter } from "./VisualColorFilter";

interface CatalogueBrowserProps {
  products: ProductCardData[];
  total: number;
  page: number;
  totalPages: number;
  categories: Array<{ id: string; name: string; slug: string }>;
  collections: Array<{ id: string; name: string; slug: string }>;
  facets: {
    colors?: string[];
    fabrics?: string[];
    crafts?: string[];
    minPricePaise: number;
    maxPricePaise: number;
    discoveryFacets?: SearchFacetsSummary;
  };
  discoveryFacets?: SearchFacetsSummary;
  parsedIntent?: ParsedBridalIntent;
  didYouMean?: string | null;
  relatedCategories?: Array<{
    id: string;
    name: string;
    slug: string;
    productCount: number;
  }>;
  lockedCategorySlug?: string;
  lockedCollectionSlug?: string;
}

const PRICE_RANGES = [
  { key: "under_50k", label: "Under ₹50,000", min: "", max: "5000000" },
  {
    key: "50k_to_100k",
    label: "₹50,000 – ₹1,00,000",
    min: "5000000",
    max: "10000000",
  },
  { key: "above_100k", label: "Above ₹1,00,000", min: "10000000", max: "" },
] as const;

function splitParamValues(params: URLSearchParams, keys: string[]): string[] {
  const out: string[] = [];
  for (const key of keys) {
    for (const val of params.getAll(key)) {
      for (const part of val.split(",")) {
        const clean = part.trim();
        if (clean && !out.includes(clean)) out.push(clean);
      }
    }
  }
  return out;
}

function FacetChecklistSection({
  title,
  buckets,
  selected,
  onToggle,
  defaultOpen = true,
}: {
  title: string;
  buckets: FacetBucket[];
  selected: string[];
  onToggle: (val: string) => void;
  defaultOpen?: boolean;
}) {
  const [expanded, setExpanded] = useState(defaultOpen || selected.length > 0);
  const [showAll, setShowAll] = useState(false);

  if (buckets.length === 0) return null;
  const visible = showAll ? buckets : buckets.slice(0, 6);

  return (
    <div className="border-t border-[#E7E1D8] pt-4 space-y-2.5">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center justify-between text-left"
        aria-expanded={expanded}
      >
        <span className="text-xs uppercase tracking-[0.16em] text-[#78716C] font-semibold">
          {title}
          {selected.length > 0 ? ` (${selected.length})` : ""}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[#78716C] transition-transform ${
            expanded ? "rotate-180" : ""
          }`}
        />
      </button>

      {expanded ? (
        <div className="space-y-1.5">
          {visible.map((b) => {
            const isChecked = selected.includes(b.value);
            return (
              <button
                key={b.value}
                type="button"
                aria-pressed={isChecked}
                onClick={() => onToggle(b.value)}
                className="w-full flex items-center justify-between gap-2 py-1 text-left text-xs group"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-3.5 h-3.5 border flex items-center justify-center shrink-0 transition-colors ${
                      isChecked
                        ? "bg-[#2C1810] border-[#2C1810] text-white"
                        : "bg-white border-[#D6CEC2] group-hover:border-[#A67C52]"
                    }`}
                  >
                    {isChecked ? <Check className="w-2.5 h-2.5" /> : null}
                  </span>
                  <span
                    className={`truncate ${
                      isChecked
                        ? "font-semibold text-[#1C1917]"
                        : "text-[#57534E] group-hover:text-[#1C1917]"
                    }`}
                  >
                    {b.label}
                  </span>
                </span>
                <span className="text-[11px] text-[#78716C] shrink-0">
                  {b.count}
                </span>
              </button>
            );
          })}

          {buckets.length > 6 ? (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="text-[11px] font-medium text-[#8E6640] hover:text-[#2C1810] pt-1"
            >
              {showAll ? "Show less" : `Show all ${buckets.length}`}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function CatalogueBrowser({
  products,
  total,
  page,
  totalPages,
  categories,
  collections,
  facets,
  discoveryFacets,
  parsedIntent,
  didYouMean,
  relatedCategories,
  lockedCategorySlug,
  lockedCollectionSlug,
}: CatalogueBrowserProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const urlSearch = searchParams.get("search") ?? searchParams.get("q") ?? "";
  const [localSearch, setLocalSearch] = useState(urlSearch);
  const [draftQueryString, setDraftQueryString] = useState(searchParams.toString());
  const isFirstRender = useRef(true);

  useEffect(() => {
    setLocalSearch(urlSearch);
  }, [urlSearch]);

  useEffect(() => {
    if (!drawerOpen) return;
    setDraftQueryString(searchParams.toString());
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [drawerOpen, searchParams]);

  const effectiveFacets = discoveryFacets ?? facets.discoveryFacets;

  const commitUrlParams = React.useCallback(
    (next: URLSearchParams) => {
      const qs = next.toString();
      startTransition(() => {
        router.push(qs ? `${pathname}?${qs}` : pathname);
      });
    },
    [pathname, router]
  );

  const applyUpdates = React.useCallback(
    (updates: Record<string, string | null>, targetDraft = false) => {
      const base = new URLSearchParams(
        targetDraft ? draftQueryString : searchParams.toString()
      );
      for (const [k, v] of Object.entries(updates)) {
        if (v && v.trim()) {
          base.set(k, v.trim());
        } else {
          base.delete(k);
        }
      }
      if (!("page" in updates)) {
        base.delete("page");
      }
      if (updates.search && !base.get("sort")) {
        base.set("sort", "relevance");
      }
      if (targetDraft) {
        setDraftQueryString(base.toString());
      } else {
        commitUrlParams(base);
      }
    },
    [draftQueryString, searchParams, commitUrlParams]
  );

  const toggleMultiParam = React.useCallback(
    (
      key: string,
      legacyAliases: string[],
      value: string,
      targetDraft = false
    ) => {
      const base = new URLSearchParams(
        targetDraft ? draftQueryString : searchParams.toString()
      );
      const current = splitParamValues(base, [key, ...legacyAliases]);
      const nextList = current.includes(value)
        ? current.filter((v) => v !== value)
        : [...current, value];

      for (const alias of legacyAliases) base.delete(alias);
      if (nextList.length > 0) {
        base.set(key, nextList.join(","));
      } else {
        base.delete(key);
      }
      base.delete("page");

      if (targetDraft) {
        setDraftQueryString(base.toString());
      } else {
        commitUrlParams(base);
      }
    },
    [draftQueryString, searchParams, commitUrlParams]
  );

  // Debounced live search update
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const trimmed = localSearch.trim();
    if (trimmed === urlSearch.trim()) return;
    const timer = setTimeout(() => {
      const next = new URLSearchParams(searchParams.toString());
      next.delete("q");
      next.delete("page");
      if (trimmed) {
        next.set("search", trimmed);
        if (!next.get("sort")) next.set("sort", "relevance");
      } else {
        next.delete("search");
      }
      commitUrlParams(next);
    }, 300);
    return () => clearTimeout(timer);
  }, [localSearch, urlSearch, searchParams, pathname, router]);

  const clearAll = (targetDraft = false) => {
    if (targetDraft) {
      setDraftQueryString("");
      return;
    }
    setLocalSearch("");
    startTransition(() => {
      router.push(pathname);
    });
  };

  const liveParams = useMemo(
    () => new URLSearchParams(searchParams.toString()),
    [searchParams]
  );

  const readState = React.useCallback(
    (params: URLSearchParams) => ({
      categories: lockedCategorySlug
        ? [lockedCategorySlug]
        : splitParamValues(params, ["categories", "category"]),
      collections: lockedCollectionSlug
        ? [lockedCollectionSlug]
        : splitParamValues(params, ["collections", "collection"]),
      colorFamilies: splitParamValues(params, ["colorFamilies"]),
      shades: splitParamValues(params, ["shades", "color"]),
      fabrics: splitParamValues(params, ["fabrics", "fabric"]),
      embroidery: splitParamValues(params, ["embroidery", "craft"]),
      occasions: splitParamValues(params, ["occasions", "occasion"]),
      styles: splitParamValues(params, ["styles", "style"]),
      motifs: splitParamValues(params, ["motifs", "motif"]),
      embellishmentLevels: splitParamValues(params, [
        "embellishmentLevels",
        "embellishment",
      ]),
      sizes: splitParamValues(params, ["sizes", "size"]),
      customizationAvailable: params.get("customizationAvailable") ?? "",
      featured: params.get("featured") ?? "",
      newArrival: params.get("newArrival") ?? "",
      discounted: params.get("discounted") ?? "",
      minPrice: params.get("minPricePaise") ?? "",
      maxPrice: params.get("maxPricePaise") ?? "",
    }),
    [lockedCategorySlug, lockedCollectionSlug]
  );

  const liveState = useMemo(
    () => readState(liveParams),
    [readState, liveParams]
  );
  const activeSort =
    searchParams.get("sort") ?? (urlSearch ? "relevance" : "featured");

  // Active chips from live URL state
  const activeChips = useMemo(() => {
    const chips: Array<{ label: string; onClear: () => void }> = [];
    if (urlSearch) {
      chips.push({
        label: `Search: "${urlSearch}"`,
        onClear: () => {
          setLocalSearch("");
          applyUpdates({ search: null, q: null });
        },
      });
    }
    if (!lockedCategorySlug) {
      for (const cSlug of liveState.categories) {
        const name = categories.find((c) => c.slug === cSlug)?.name ?? cSlug;
        chips.push({
          label: `Category: ${name}`,
          onClear: () => toggleMultiParam("categories", ["category"], cSlug),
        });
      }
    }
    if (!lockedCollectionSlug) {
      for (const colSlug of liveState.collections) {
        const name =
          collections.find((c) => c.slug === colSlug)?.name ?? colSlug;
        chips.push({
          label: `Collection: ${name}`,
          onClear: () => toggleMultiParam("collections", ["collection"], colSlug),
        });
      }
    }
    for (const fam of liveState.colorFamilies) {
      chips.push({
        label: `Palette: ${fam}`,
        onClear: () => toggleMultiParam("colorFamilies", [], fam),
      });
    }
    for (const sh of liveState.shades) {
      chips.push({
        label: `Shade: ${sh}`,
        onClear: () => toggleMultiParam("shades", ["color"], sh),
      });
    }
    for (const fab of liveState.fabrics) {
      chips.push({
        label: `Fabric: ${fab}`,
        onClear: () => toggleMultiParam("fabrics", ["fabric"], fab),
      });
    }
    for (const cr of liveState.embroidery) {
      chips.push({
        label: `Craft: ${cr}`,
        onClear: () => toggleMultiParam("embroidery", ["craft"], cr),
      });
    }
    for (const occ of liveState.occasions) {
      chips.push({
        label: `Occasion: ${occ}`,
        onClear: () => toggleMultiParam("occasions", ["occasion"], occ),
      });
    }
    for (const st of liveState.styles) {
      chips.push({
        label: `Style: ${st}`,
        onClear: () => toggleMultiParam("styles", ["style"], st),
      });
    }
    for (const mt of liveState.motifs) {
      chips.push({
        label: `Motif: ${mt}`,
        onClear: () => toggleMultiParam("motifs", ["motif"], mt),
      });
    }
    for (const emb of liveState.embellishmentLevels) {
      chips.push({
        label: `Work: ${emb}`,
        onClear: () =>
          toggleMultiParam("embellishmentLevels", ["embellishment"], emb),
      });
    }
    for (const sz of liveState.sizes) {
      chips.push({
        label: `Size: ${sz}`,
        onClear: () => toggleMultiParam("sizes", ["size"], sz),
      });
    }
    if (liveState.featured === "true") {
      chips.push({
        label: "Featured Pieces",
        onClear: () => applyUpdates({ featured: null }),
      });
    }
    if (liveState.newArrival === "true") {
      chips.push({
        label: "New Arrivals",
        onClear: () => applyUpdates({ newArrival: null }),
      });
    }
    if (liveState.discounted === "true") {
      chips.push({
        label: "Special Offers",
        onClear: () => applyUpdates({ discounted: null }),
      });
    }
    if (liveState.customizationAvailable === "true") {
      chips.push({
        label: "Bespoke Sizing Available",
        onClear: () => applyUpdates({ customizationAvailable: null }),
      });
    }
    if (liveState.minPrice || liveState.maxPrice) {
      const minTxt = liveState.minPrice
        ? formatINR(Number(liveState.minPrice))
        : "₹0";
      const maxTxt = liveState.maxPrice
        ? formatINR(Number(liveState.maxPrice))
        : "Any";
      chips.push({
        label: `Price: ${minTxt} – ${maxTxt}`,
        onClear: () =>
          applyUpdates({ minPricePaise: null, maxPricePaise: null }),
      });
    }
    return chips;
  }, [
    liveState,
    urlSearch,
    categories,
    collections,
    lockedCategorySlug,
    lockedCollectionSlug,
    applyUpdates,
    toggleMultiParam,
  ]);

  const renderFilterSidebar = (isMobileDraft: boolean) => {
    const state = isMobileDraft
      ? readState(new URLSearchParams(draftQueryString))
      : liveState;

    const categoryBuckets: FacetBucket[] =
      effectiveFacets?.categories ??
      categories.map((c) => ({
        value: c.slug,
        label: c.name,
        count: 0,
      }));
    const collectionBuckets: FacetBucket[] =
      effectiveFacets?.collections ??
      collections.map((c) => ({
        value: c.slug,
        label: c.name,
        count: 0,
      }));
    const fabricBuckets: FacetBucket[] =
      effectiveFacets?.fabrics ??
      (facets.fabrics ?? []).map((f) => ({ value: f, label: f, count: 0 }));
    const craftBuckets: FacetBucket[] =
      effectiveFacets?.embroidery ??
      (facets.crafts ?? []).map((c) => ({ value: c, label: c, count: 0 }));

    return (
      <div className="space-y-5">
        {!isMobileDraft ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              applyUpdates({ search: localSearch.trim() || null, q: null });
            }}
            className="space-y-2"
          >
            <label
              htmlFor="sidebar-elastic-search"
              className="text-xs uppercase tracking-[0.16em] text-[#78716C] font-semibold block"
            >
              Elastic Search
            </label>
            <div className="flex border border-[#E7E1D8] bg-white focus-within:border-[#A67C52]">
              <input
                id="sidebar-elastic-search"
                type="search"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="Shade, craft, weave, SKU or price..."
                className="w-full px-3 py-2 text-sm focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Apply search filter"
                className="px-3 text-[#57534E] hover:text-[#1C1917]"
              >
                <Search className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[11px] text-[#78716C]">
              Try &ldquo;emerald silk under 50000&rdquo; or &ldquo;zardosi&rdquo;
            </p>
          </form>
        ) : null}

        {/* Visual Colour Swatch Filter */}
        <div className="border-t border-[#E7E1D8] pt-4">
          <p className="text-xs uppercase tracking-[0.16em] text-[#78716C] font-semibold mb-3">
            Colour Swatches
          </p>
          {effectiveFacets ? (
            <VisualColorFilter
              colorFamilies={effectiveFacets.colorFamilies}
              shades={effectiveFacets.shades}
              selectedFamilies={state.colorFamilies}
              selectedShades={state.shades}
              onToggleFamily={(fam) =>
                toggleMultiParam("colorFamilies", [], fam, isMobileDraft)
              }
              onToggleShade={(sh) =>
                toggleMultiParam("shades", ["color"], sh, isMobileDraft)
              }
            />
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {(facets.colors ?? []).map((c) => {
                const selected = state.shades.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() =>
                      toggleMultiParam("shades", ["color"], c, isMobileDraft)
                    }
                    className={`px-2.5 py-1 text-xs border ${
                      selected
                        ? "bg-[#2C1810] text-white border-[#2C1810]"
                        : "bg-white text-[#57534E] border-[#E7E1D8]"
                    }`}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Price Range */}
        <div className="border-t border-[#E7E1D8] pt-4 space-y-2">
          <p className="text-xs uppercase tracking-[0.16em] text-[#78716C] font-semibold">
            Price Range
          </p>
          <div className="space-y-1.5">
            {PRICE_RANGES.map((range) => {
              const isSelected =
                state.minPrice === range.min && state.maxPrice === range.max;
              const count = effectiveFacets?.priceRanges.find(
                (r) => r.key === range.key
              )?.count;
              return (
                <button
                  key={range.label}
                  type="button"
                  onClick={() =>
                    applyUpdates(
                      isSelected
                        ? { minPricePaise: null, maxPricePaise: null }
                        : {
                            minPricePaise: range.min || null,
                            maxPricePaise: range.max || null,
                          },
                      isMobileDraft
                    )
                  }
                  className={`flex items-center justify-between text-left text-xs w-full px-2.5 py-1.5 border transition-colors ${
                    isSelected
                      ? "bg-[#2C1810] text-white border-[#2C1810]"
                      : "bg-white text-[#57534E] border-[#E7E1D8] hover:border-[#A67C52]"
                  }`}
                >
                  <span>{range.label}</span>
                  {count !== undefined ? (
                    <span
                      className={`text-[10px] ${
                        isSelected ? "text-[#E5C89B]" : "text-[#78716C]"
                      }`}
                    >
                      {count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {!lockedCategorySlug ? (
          <FacetChecklistSection
            title="Category"
            buckets={categoryBuckets}
            selected={state.categories}
            onToggle={(v) =>
              toggleMultiParam("categories", ["category"], v, isMobileDraft)
            }
          />
        ) : null}

        {!lockedCollectionSlug ? (
          <FacetChecklistSection
            title="Collection"
            buckets={collectionBuckets}
            selected={state.collections}
            onToggle={(v) =>
              toggleMultiParam("collections", ["collection"], v, isMobileDraft)
            }
          />
        ) : null}

        <FacetChecklistSection
          title="Fabric"
          buckets={fabricBuckets}
          selected={state.fabrics}
          onToggle={(v) =>
            toggleMultiParam("fabrics", ["fabric"], v, isMobileDraft)
          }
        />

        <FacetChecklistSection
          title="Embroidery & Craft"
          buckets={craftBuckets}
          selected={state.embroidery}
          onToggle={(v) =>
            toggleMultiParam("embroidery", ["craft"], v, isMobileDraft)
          }
        />

        {effectiveFacets ? (
          <>
            <FacetChecklistSection
              title="Occasion"
              buckets={effectiveFacets.occasions}
              selected={state.occasions}
              onToggle={(v) =>
                toggleMultiParam("occasions", ["occasion"], v, isMobileDraft)
              }
            />
            <FacetChecklistSection
              title="Style Aesthetic"
              buckets={effectiveFacets.styles}
              selected={state.styles}
              onToggle={(v) =>
                toggleMultiParam("styles", ["style"], v, isMobileDraft)
              }
              defaultOpen={false}
            />
            <FacetChecklistSection
              title="Motif & Pattern"
              buckets={effectiveFacets.motifs}
              selected={state.motifs}
              onToggle={(v) =>
                toggleMultiParam("motifs", ["motif"], v, isMobileDraft)
              }
              defaultOpen={false}
            />
            <FacetChecklistSection
              title="Embellishment Level"
              buckets={effectiveFacets.embellishmentLevels}
              selected={state.embellishmentLevels}
              onToggle={(v) =>
                toggleMultiParam(
                  "embellishmentLevels",
                  ["embellishment"],
                  v,
                  isMobileDraft
                )
              }
              defaultOpen={false}
            />
            <FacetChecklistSection
              title="Sizes & Fit"
              buckets={effectiveFacets.sizes}
              selected={state.sizes}
              onToggle={(v) =>
                toggleMultiParam("sizes", ["size"], v, isMobileDraft)
              }
              defaultOpen={false}
            />
          </>
        ) : null}

        {/* Curated Flags */}
        <div className="border-t border-[#E7E1D8] pt-4 space-y-2">
          <p className="text-xs uppercase tracking-[0.16em] text-[#78716C] font-semibold">
            Editorial Curation
          </p>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() =>
                applyUpdates(
                  { featured: state.featured === "true" ? null : "true" },
                  isMobileDraft
                )
              }
              className={`px-2.5 py-1 text-xs border ${
                state.featured === "true"
                  ? "bg-[#2C1810] text-white border-[#2C1810]"
                  : "bg-white text-[#57534E] border-[#E7E1D8]"
              }`}
            >
              Featured
              {effectiveFacets ? ` (${effectiveFacets.featuredCount})` : ""}
            </button>
            <button
              type="button"
              onClick={() =>
                applyUpdates(
                  { newArrival: state.newArrival === "true" ? null : "true" },
                  isMobileDraft
                )
              }
              className={`px-2.5 py-1 text-xs border ${
                state.newArrival === "true"
                  ? "bg-[#2C1810] text-white border-[#2C1810]"
                  : "bg-white text-[#57534E] border-[#E7E1D8]"
              }`}
            >
              New Arrivals
              {effectiveFacets ? ` (${effectiveFacets.newArrivalsCount})` : ""}
            </button>
            <button
              type="button"
              onClick={() =>
                applyUpdates(
                  {
                    customizationAvailable:
                      state.customizationAvailable === "true" ? null : "true",
                  },
                  isMobileDraft
                )
              }
              className={`px-2.5 py-1 text-xs border ${
                state.customizationAvailable === "true"
                  ? "bg-[#2C1810] text-white border-[#2C1810]"
                  : "bg-white text-[#57534E] border-[#E7E1D8]"
              }`}
            >
              Bespoke Sizing
            </button>
          </div>
        </div>

        {!isMobileDraft ? (
          <button
            type="button"
            onClick={() => clearAll(false)}
            className="text-xs underline underline-offset-4 text-[#78716C] hover:text-[#1C1917]"
          >
            Reset all filters
          </button>
        ) : null}
      </div>
    );
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-12">
      {/* Quick Category Pills (on full catalogue & search pages) */}
      {!lockedCategorySlug && categories.length > 0 ? (
        <div
          className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-3.5 mb-5 border-b border-[#E7E1D8] pr-4"
          style={{
            maskImage: "linear-gradient(to right, black 0%, black 92%, transparent 100%)",
            WebkitMaskImage: "linear-gradient(to right, black 0%, black 92%, transparent 100%)",
          }}
        >
          <button
            type="button"
            onClick={() =>
              applyUpdates({ categories: null, category: null })
            }
            className={`px-4 py-1.5 text-xs uppercase tracking-[0.12em] whitespace-nowrap border transition-colors ${
              liveState.categories.length === 0
                ? "bg-[#2C1810] text-white border-[#2C1810]"
                : "bg-white text-[#57534E] border-[#E7E1D8] hover:border-[#A67C52]"
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => {
            const active = liveState.categories.includes(cat.slug);
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() =>
                  toggleMultiParam("categories", ["category"], cat.slug)
                }
                className={`px-4 py-1.5 text-xs uppercase tracking-[0.12em] whitespace-nowrap border transition-colors ${
                  active
                    ? "bg-[#2C1810] text-white border-[#2C1810]"
                    : "bg-white text-[#57534E] border-[#E7E1D8] hover:border-[#A67C52]"
                }`}
              >
                {cat.name}
              </button>
            );
          })}
        </div>
      ) : null}

      {/* NLP Parsed Intent Highlights */}
      {parsedIntent && parsedIntent.highlights.length > 0 ? (
        <div className="mb-5 px-4 py-3 bg-[#F3EFE9] border border-[#E7E1D8] flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.14em] text-[#8E6640] font-semibold mr-1">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Understood Intent:
          </span>
          {parsedIntent.highlights.map((h) => (
            <span
              key={`${h.type}-${h.value}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-[#E7E1D8] text-[#1C1917]"
            >
              {h.hex ? (
                <span
                  className="w-2.5 h-2.5 rounded-full border border-black/20"
                  style={{ backgroundColor: h.hex }}
                  aria-hidden="true"
                />
              ) : null}
              <span>{h.label}</span>
            </span>
          ))}
        </div>
      ) : null}

      {/* Spelling Correction Banner */}
      {didYouMean ? (
        <div className="mb-5 px-4 py-3 bg-white border border-[#A67C52]/50 text-sm text-[#1C1917] flex flex-wrap items-center gap-2">
          <span className="text-[#57534E]">Did you mean:</span>
          <button
            type="button"
            onClick={() => {
              setLocalSearch(didYouMean);
              applyUpdates({ search: didYouMean, q: null, sort: "relevance" });
            }}
            className="font-semibold text-[#2C1810] underline underline-offset-4 hover:text-[#8E6640]"
          >
            {didYouMean}
          </button>
        </div>
      ) : null}

      {/* Top Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 sm:pb-6 mb-6 border-b border-[#E7E1D8]">
        <div className="flex items-center justify-between gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="lg:hidden inline-flex items-center gap-2 px-3.5 py-2 text-xs uppercase tracking-wider border border-[#E7E1D8] bg-white shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filters
            {activeChips.length > 0 ? ` (${activeChips.length})` : ""}
          </button>

          <div className="flex sm:hidden items-center gap-2">
            <label
              htmlFor="catalogue-sort-mobile"
              className="text-[11px] uppercase tracking-wider text-[#78716C]"
            >
              Sort
            </label>
            <select
              id="catalogue-sort-mobile"
              value={activeSort}
              onChange={(e) => applyUpdates({ sort: e.target.value })}
              className="px-2.5 py-2 text-xs bg-white border border-[#E7E1D8]"
            >
              <option value="featured">Featured</option>
              <option value="relevance">Relevance</option>
              <option value="newest">Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="name_asc">Name: A to Z</option>
            </select>
          </div>

          <p className="hidden sm:inline-flex text-sm text-[#57534E] items-center gap-2">
            <span>
              Showing{" "}
              <span className="font-semibold text-[#1C1917]">
                {products.length}
              </span>{" "}
              of <span className="font-semibold text-[#1C1917]">{total}</span>{" "}
              pieces
            </span>
            {isPending ? (
              <span
                role="status"
                aria-label="Updating catalogue"
                className="inline-block w-16 h-2 bg-[#DED6CA] animate-skeleton-pulse"
              />
            ) : null}
          </p>
        </div>

        <p className="sm:hidden text-xs text-[#57534E] inline-flex items-center gap-2">
          <span>
            Showing{" "}
            <span className="font-semibold text-[#1C1917]">
              {products.length}
            </span>{" "}
            of <span className="font-semibold text-[#1C1917]">{total}</span>{" "}
            pieces
          </span>
          {isPending ? (
            <span
              role="status"
              aria-label="Updating catalogue"
              className="inline-block w-12 h-2 bg-[#DED6CA] animate-skeleton-pulse"
            />
          ) : null}
        </p>

        <div className="hidden sm:flex items-center gap-3">
          <label
            htmlFor="catalogue-sort"
            className="text-xs uppercase tracking-wider text-[#78716C]"
          >
            Sort
          </label>
          <select
            id="catalogue-sort"
            value={activeSort}
            onChange={(e) => applyUpdates({ sort: e.target.value })}
            className="px-3 py-2 text-sm bg-white border border-[#E7E1D8]"
          >
            <option value="featured">Featured</option>
            <option value="relevance">Relevance</option>
            <option value="newest">Newest Arrivals</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="name_asc">Name: A to Z</option>
          </select>
        </div>
      </div>

      {/* Removable Active Filter Chips */}
      {activeChips.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 mb-6">
          {activeChips.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={chip.onClear}
              className="inline-flex items-center gap-1.5 px-3 py-1 text-xs bg-[#F3EFE9] border border-[#E7E1D8] text-[#1C1917] hover:border-[#2C1810]"
            >
              <span>{chip.label}</span>
              <X className="w-3 h-3" />
            </button>
          ))}
          <button
            type="button"
            onClick={() => clearAll(false)}
            className="text-xs text-[#8E6640] hover:text-[#2C1810] underline underline-offset-4 px-2"
          >
            Clear All
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <aside className="hidden lg:block lg:col-span-3">
          {renderFilterSidebar(false)}
        </aside>

        <div
          className={`lg:col-span-9 transition-opacity duration-150 ease-out ${
            isPending ? "opacity-65 pointer-events-none" : "opacity-100"
          }`}
          aria-busy={isPending}
        >
          {products.length === 0 ? (
            <div className="bg-white border border-[#E7E1D8] p-10 sm:p-12 text-center space-y-6">
              <div className="space-y-2 max-w-md mx-auto">
                <p className="font-editorial text-2xl sm:text-3xl text-[#1C1917]">
                  No matching pieces found
                </p>
                <p className="text-sm text-[#57534E]">
                  Try broadening a shade, weave, or price constraint—or explore
                  related bridal silhouettes below.
                </p>
              </div>

              <div className="flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => clearAll(false)}
                  className="px-5 py-2.5 text-xs uppercase tracking-wider text-white bg-[#2C1810] press-feedback"
                >
                  Clear All Filters
                </button>
                <Link
                  href="/products"
                  className="px-5 py-2.5 text-xs uppercase tracking-wider text-[#2C1810] border border-[#E7E1D8] hover:border-[#A67C52]"
                >
                  Browse Full Catalogue
                </Link>
              </div>

              {relatedCategories && relatedCategories.length > 0 ? (
                <div className="pt-6 border-t border-[#F3EFE9] space-y-3">
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[#78716C] font-semibold">
                    Related Silhouettes
                  </p>
                  <div className="flex flex-wrap justify-center gap-2">
                    {relatedCategories.map((cat) => (
                      <Link
                        key={cat.id}
                        href={`/categories/${cat.slug}`}
                        className="px-3.5 py-1.5 text-xs bg-[#FAF8F5] border border-[#E7E1D8] hover:border-[#A67C52] text-[#1C1917]"
                      >
                        {cat.name} ({cat.productCount})
                      </Link>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {products.map((product, idx) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  staggerIndex={idx}
                />
              ))}
            </div>
          )}

          {totalPages > 1 ? (
            <div className="mt-10 flex items-center justify-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => applyUpdates({ page: String(page - 1) })}
                className="px-4 py-2 text-xs border border-[#E7E1D8] bg-white disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-xs text-[#57534E] px-3">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => applyUpdates({ page: String(page + 1) })}
                className="px-4 py-2 text-xs border border-[#E7E1D8] bg-white disabled:opacity-40"
              >
                Next
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {/* Mobile Filter Drawer with Staged Apply & Reset Controls (Portaled to escape <main> stacking context) */}
      {drawerOpen && typeof document !== "undefined"
        ? createPortal(
            <div
              className="fixed inset-0 z-50 lg:hidden bg-black/45"
              role="dialog"
              aria-modal="true"
              aria-label="Catalogue Filters"
              onClick={(e) => {
                if (e.target === e.currentTarget) setDrawerOpen(false);
              }}
            >
              <div className="bg-[#FAF8F5] w-80 max-w-[90vw] h-dvh flex flex-col shadow-2xl">
                <div className="flex items-center justify-between px-5 py-4 border-b border-[#E7E1D8] shrink-0">
                  <span className="font-editorial text-xl">Filter Pieces</span>
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    aria-label="Close filters"
                    className="w-10 h-10 -mr-2 inline-flex items-center justify-center"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto px-5 py-5">
                  {renderFilterSidebar(true)}
                </div>
                <div className="px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#E7E1D8] bg-white flex items-center gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => clearAll(true)}
                    className="flex-1 py-2.5 text-xs uppercase tracking-wider border border-[#E7E1D8] text-[#57534E]"
                  >
                    Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      commitUrlParams(new URLSearchParams(draftQueryString));
                      setDrawerOpen(false);
                    }}
                    className="flex-1 py-2.5 text-xs uppercase tracking-wider text-white bg-[#2C1810]"
                  >
                    Apply Filters
                  </button>
                </div>
              </div>
            </div>,
            document.body
          )
        : null}
    </div>
  );
}
