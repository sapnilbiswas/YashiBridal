"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Clock,
  Search,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import type { SearchAutocompleteResult } from "@repo/types";
import { buildCloudinaryUrl, formatINR } from "@repo/utils";
import { trackAnalyticsClient } from "@/lib/analytics-client";
import { SwatchDisc } from "@/components/products/VisualColorFilter";

const RECENT_SEARCHES_KEY = "yb_recent_searches";

const CURATED_INSPIRATION_PROMPTS = [
  "Royal maroon velvet bridal lehenga",
  "Champagne gold reception outfit",
  "Emerald green silk under 50000",
  "Heavy zardozi wedding dupatta",
];

interface GlobalSearchOverlayProps {
  open: boolean;
  onClose: () => void;
}

export function GlobalSearchOverlay({ open, onClose }: GlobalSearchOverlayProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [results, setResults] = useState<SearchAutocompleteResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.filter((s): s is string => typeof s === "string").slice(0, 6);
        }
      }
    } catch {
      // Ignore storage errors in private mode
    }
    return [];
  });

  useEffect(() => {
    if (!open) return;
    setActiveIndex(-1);
    const focusTimer = setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    return () => clearTimeout(focusTimer);
  }, [open]);

  // 180ms debounced autocomplete fetch with AbortController cancellation
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(searchTerm.trim())}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = (await res.json()) as SearchAutocompleteResult;
          setResults(data);
        }
      } catch {
        // Ignore aborted or transient fetch errors
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 180);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [searchTerm, open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const recordRecent = (q: string) => {
    const clean = q.trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const next = [
        clean,
        ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase()),
      ].slice(0, 6);
      try {
        window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const clearRecent = () => {
    setRecentSearches([]);
    try {
      window.localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch {
      // Ignore storage errors
    }
  };

  const navigateToSearch = (query: string) => {
    const q = query.trim();
    if (!q) return;
    recordRecent(q);
    trackAnalyticsClient({
      eventType: "SEARCH",
      searchQuery: q,
      searchResultCount: results?.products.length ?? null,
      searchEngine: results?.engine ?? null,
    });
    onClose();
    router.push(`/search?q=${encodeURIComponent(q)}`);
  };

  const selectableItems = useMemo(() => {
    if (!results) return [];
    const entries: Array<{ id: string; href: string; label: string; productId?: string }> = [];
    for (const prod of results.products) {
      entries.push({
        id: `prod-${prod.id}`,
        href: `/products/${prod.slug}`,
        label: prod.name,
        productId: prod.id,
      });
    }
    for (const cat of results.categories.slice(0, 3)) {
      entries.push({
        id: `cat-${cat.id}`,
        href: `/categories/${cat.slug}`,
        label: cat.name,
      });
    }
    for (const col of results.collections.slice(0, 2)) {
      entries.push({
        id: `col-${col.id}`,
        href: `/collections/${col.slug}`,
        label: col.name,
      });
    }
    return entries;
  }, [results]);

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (selectableItems.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % selectableItems.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? selectableItems.length - 1 : prev - 1));
    } else if (e.key === "Enter" && activeIndex >= 0 && selectableItems[activeIndex]) {
      e.preventDefault();
      const target = selectableItems[activeIndex]!;
      if (searchTerm.trim()) {
        recordRecent(searchTerm.trim());
        trackAnalyticsClient({
          eventType: "SEARCH",
          searchQuery: searchTerm.trim(),
          productId: target.productId,
          searchResultCount: results?.products.length ?? null,
          searchEngine: results?.engine ?? null,
        });
      }
      onClose();
      router.push(target.href);
    }
  };

  if (!open || typeof document === "undefined") return null;

  const trimmedTerm = searchTerm.trim();

  return createPortal(
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Global bridal product discovery search"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#FAF8F5] border-b border-[#E7E1D8] shadow-2xl w-full max-h-[92dvh] overflow-y-auto animate-panel-enter">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-10 py-4 sm:py-8 space-y-5 sm:space-y-6">
          {/* Header & Large Luxury Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              navigateToSearch(searchTerm);
            }}
            className="flex flex-wrap sm:flex-nowrap items-center gap-2 sm:gap-3 pb-3.5 sm:pb-4 border-b border-[#D8CFC3]"
          >
            <div className="flex items-center gap-2.5 flex-1 min-w-0">
              <Search className="w-5 h-5 text-[#8E6640] shrink-0" aria-hidden="true" />
              <input
                ref={inputRef}
                type="search"
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={Boolean(results)}
                aria-controls="yb-global-search-listbox"
                aria-activedescendant={
                  activeIndex >= 0 && selectableItems[activeIndex]
                    ? selectableItems[activeIndex]!.id
                    : undefined
                }
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setActiveIndex(-1);
                }}
                onKeyDown={handleInputKeyDown}
                placeholder="Search shade, silk, craft or SKU..."
                aria-label="Search bridal products, colours, fabrics, crafts or occasions"
                className="w-full min-w-0 py-1.5 text-base sm:text-xl font-editorial bg-transparent text-[#1C1917] placeholder:text-[#78716C]/75 outline-none focus:outline-none focus-visible:outline-none"
              />
              {trimmedTerm ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm("");
                    inputRef.current?.focus();
                  }}
                  className="text-xs uppercase tracking-wider text-[#78716C] hover:text-[#1C1917] px-1.5 shrink-0"
                >
                  Clear
                </button>
              ) : null}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="submit"
                className="px-3.5 sm:px-5 py-2 sm:py-2.5 text-[11px] sm:text-xs uppercase tracking-[0.12em] sm:tracking-[0.14em] text-white font-medium shrink-0 press-feedback"
                style={{ backgroundColor: "var(--brand-primary)" }}
              >
                Discover
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close search"
                className="p-2 text-[#57534E] hover:text-[#1C1917] border border-transparent hover:border-[#E7E1D8]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </form>

          {/* Parsed Natural-Language Intent Highlights */}
          {trimmedTerm && results && results.parsedIntent.highlights.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 text-[11px] uppercase tracking-[0.14em] text-[#8E6640] font-semibold mr-1">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Understood
              </span>
              {results.parsedIntent.highlights.map((h) => (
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

          {/* Spelling Suggestion */}
          {results?.didYouMean ? (
            <div className="flex items-center gap-2 text-xs text-[#57534E] bg-[#F3EFE9] px-3.5 py-2 border border-[#E7E1D8]">
              <span>Did you mean:</span>
              <button
                type="button"
                onClick={() => setSearchTerm(results.didYouMean!)}
                className="font-semibold text-[#2C1810] underline underline-offset-4 hover:text-[#8E6640]"
              >
                {results.didYouMean}
              </button>
            </div>
          ) : null}

          {/* Empty Query Discovery: Recent + Popular + Natural-Language Examples */}
          {!trimmedTerm ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {recentSearches.length > 0 ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] uppercase tracking-[0.16em] text-[#78716C] font-semibold inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      Recent Searches
                    </p>
                    <button
                      type="button"
                      onClick={clearRecent}
                      className="text-[11px] text-[#78716C] hover:text-[#1C1917] underline"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {recentSearches.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => navigateToSearch(term)}
                        className="px-3 py-1.5 text-xs bg-white border border-[#E7E1D8] hover:border-[#A67C52] text-[#1C1917]"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="space-y-2.5">
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#78716C] font-semibold inline-flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-[#8E6640]" aria-hidden="true" />
                  {results?.popularSearches?.length ? "Popular Atelier Searches" : "Try Descriptive Discovery"}
                </p>
                <div className="flex flex-wrap gap-2">
                  {(results?.popularSearches?.length
                    ? results.popularSearches.map((p) => p.query)
                    : CURATED_INSPIRATION_PROMPTS
                  ).map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => navigateToSearch(prompt)}
                      className="px-3 py-1.5 text-xs bg-[#F3EFE9] border border-[#E7E1D8] hover:border-[#A67C52] text-[#2C1810]"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {/* Suggested Swatches, Fabrics & Categories */}
          {results ? (
            <div className="space-y-5">
              {(results.suggestedShades.length > 0 ||
                results.suggestedFabrics.length > 0 ||
                results.categories.length > 0) ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-1">
                  {results.suggestedShades.length > 0 ? (
                    <div className="lg:col-span-5 space-y-2">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-[#78716C] font-semibold">
                        Suggested Bridal Shades
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {results.suggestedShades.slice(0, 6).map((shade) => (
                          <Link
                            key={shade.shadeName}
                            href={`/products?shades=${encodeURIComponent(shade.shadeName)}`}
                            onClick={onClose}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs bg-white border border-[#E7E1D8] hover:border-[#A67C52] text-[#1C1917]"
                          >
                            <SwatchDisc shade={shade} size="xs" />
                            <span>{shade.shadeName}</span>
                            <span className="text-[10px] text-[#78716C]">({shade.count})</span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {results.suggestedFabrics.length > 0 || results.suggestedCrafts.length > 0 ? (
                    <div className="lg:col-span-4 space-y-2">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-[#78716C] font-semibold">
                        Weaves & Craftsmanship
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {results.suggestedFabrics.slice(0, 3).map((fab) => (
                          <Link
                            key={`fab-${fab.value}`}
                            href={`/products?fabrics=${encodeURIComponent(fab.value)}`}
                            onClick={onClose}
                            className="px-2.5 py-1 text-xs bg-white border border-[#E7E1D8] hover:border-[#A67C52] text-[#57534E]"
                          >
                            {fab.label}
                          </Link>
                        ))}
                        {results.suggestedCrafts.slice(0, 3).map((craft) => (
                          <Link
                            key={`cr-${craft.value}`}
                            href={`/products?embroidery=${encodeURIComponent(craft.value)}`}
                            onClick={onClose}
                            className="px-2.5 py-1 text-xs bg-[#F3EFE9] border border-[#E7E1D8] hover:border-[#A67C52] text-[#2C1810]"
                          >
                            {craft.label}
                          </Link>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {results.categories.length > 0 || results.collections.length > 0 ? (
                    <div className="lg:col-span-3 space-y-2">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-[#78716C] font-semibold">
                        Silhouettes & Edits
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {results.categories.slice(0, 3).map((cat) => (
                          <Link
                            key={cat.id}
                            href={`/categories/${cat.slug}`}
                            onClick={onClose}
                            className="px-2.5 py-1 text-xs bg-white border border-[#E7E1D8] hover:border-[#A67C52] text-[#1C1917]"
                          >
                            {cat.name}
                          </Link>
                        ))}
                        {results.collections.slice(0, 2).map((col) => (
                          <Link
                            key={col.id}
                            href={`/collections/${col.slug}`}
                            onClick={onClose}
                            className="px-2.5 py-1 text-xs bg-[#2C1810] text-white hover:opacity-90"
                          >
                            {col.name}
                          </Link>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {/* Product Matches Listbox */}
              <div
                id="yb-global-search-listbox"
                role="listbox"
                aria-label="Matching couture pieces"
                className="space-y-2"
              >
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#78716C] font-semibold">
                  {trimmedTerm ? "Matching Pieces" : "Featured Atelier Selections"}
                </p>

                {loading && results.products.length === 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3" aria-busy="true">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-3 p-2.5 bg-white border border-[#E7E1D8]"
                      >
                        <div className="w-14 h-16 bg-[#EDE7DD] animate-skeleton-pulse shrink-0" />
                        <div className="flex-1 space-y-2">
                          <div className="h-2.5 w-16 bg-[#EDE7DD] animate-skeleton-pulse" />
                          <div className="h-4 w-3/4 bg-[#EDE7DD] animate-skeleton-pulse" />
                          <div className="h-3 w-20 bg-[#F3EFE9] animate-skeleton-pulse" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : results.products.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {results.products.map((item, idx) => {
                      const isHighlighted = activeIndex === idx;
                      return (
                        <Link
                          key={item.id}
                          id={`prod-${item.id}`}
                          role="option"
                          aria-selected={isHighlighted}
                          href={`/products/${item.slug}`}
                          onClick={() => {
                            if (trimmedTerm) {
                              recordRecent(trimmedTerm);
                              trackAnalyticsClient({
                                eventType: "SEARCH",
                                searchQuery: trimmedTerm,
                                productId: item.id,
                                searchResultCount: results.products.length,
                                searchEngine: results.engine,
                              });
                            }
                            onClose();
                          }}
                          className={`flex items-center gap-3 p-2.5 border transition-colors bg-white ${
                            isHighlighted
                              ? "border-[#2C1810] ring-1 ring-[#2C1810]"
                              : "border-[#E7E1D8] hover:border-[var(--brand-accent)]"
                          }`}
                        >
                          <img
                            src={buildCloudinaryUrl(item.imageUrl, 400)}
                            alt={item.name}
                            loading="eager"
                            decoding="async"
                            className="w-14 h-16 object-cover bg-[#F3EFE9] shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--brand-accent)] truncate">
                                {item.categoryName}
                              </p>
                              {item.primaryColorHex ? (
                                <SwatchDisc
                                  shade={{
                                    hexPrimary: item.primaryColorHex,
                                    hexSecondary: item.secondaryColorHex,
                                    isDualTone: item.isDualTone,
                                    isMetallic: false,
                                    isMulticolour: item.isMulticolour,
                                  }}
                                  size="xs"
                                />
                              ) : null}
                            </div>
                            <p className="text-sm font-medium text-[#1C1917] truncate">
                              {item.name}
                            </p>
                            <div className="flex items-baseline gap-2 mt-0.5">
                              <span className="text-xs font-semibold text-[#1C1917]">
                                {formatINR(item.basePricePaise)}
                              </span>
                              {item.originalPricePaise &&
                              item.originalPricePaise > item.basePricePaise ? (
                                <span className="text-[11px] text-[#78716C] line-through">
                                  {formatINR(item.originalPricePaise)}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-[#57534E] py-3">
                    {loading
                      ? "Searching bridal atelier..."
                      : "No immediate pieces matched. Press Discover to browse full filters & related silhouettes."}
                  </p>
                )}
              </div>

              {/* Footer Action */}
              {trimmedTerm ? (
                <div className="pt-3 border-t border-[#E7E1D8] flex flex-wrap justify-between items-center gap-2 text-xs">
                  <span className="text-[#78716C]">
                    Use ↑ ↓ and Enter to open a piece · Esc to close
                  </span>
                  <button
                    type="button"
                    onClick={() => navigateToSearch(trimmedTerm)}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#2C1810] hover:text-[var(--brand-accent)]"
                  >
                    View full discovery results <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>,
    document.body
  );
}
