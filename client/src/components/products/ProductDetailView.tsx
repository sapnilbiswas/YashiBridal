"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronDown,
  Download,
  Minus,
  Plus,
  Share2,
} from "lucide-react";
import {
  buildCloudinaryShareJpgUrl,
  buildCloudinaryUrl,
  formatINR,
  isVideoMedia,
} from "@repo/utils";
import { WhatsAppOrderButton } from "@/components/whatsapp/WhatsAppOrderButton";
import { InfiniteCarousel } from "@/components/ui/InfiniteCarousel";
import { ProductCard, type ProductCardData } from "./ProductCard";
import { ProductGallery } from "./ProductGallery";
import { trackAnalyticsClient } from "@/lib/analytics-client";
import { downloadProductPhotoFile } from "@/lib/product-photo-share";

interface ProductVariantData {
  id: string;
  sku: string | null;
  name: string;
  attributes: Record<string, string>;
  priceOverridePaise: number | null;
}

export interface ProductDetailData {
  id: string;
  slug: string;
  name: string;
  shortDescription: string;
  fullDescription: string;
  basePricePaise: number;
  originalPricePaise: number | null;
  category: { id: string; name: string; slug: string };
  collections?: Array<{
    collection: { id: string; name: string; slug: string };
  }>;
  attributes: Record<string, string>;
  specifications: Record<string, string>;
  primaryColorFamily?: string | null;
  primaryShade?: string | null;
  primaryColorHex?: string | null;
  secondaryShade?: string | null;
  secondaryColorHex?: string | null;
  metallicAccent?: string | null;
  isDualTone?: boolean;
  isMulticolour?: boolean;
  paletteTone?: string | null;
  fabrics?: string[];
  embroideryTechniques?: string[];
  occasions?: string[];
  styles?: string[];
  motifs?: string[];
  embellishmentLevel?: string | null;
  silhouette?: string | null;
  neckline?: string | null;
  sleeveStyle?: string | null;
  borderStyle?: string | null;
  customizationAvailable?: boolean;
  images: Array<{ id: string; secureUrl: string; altText: string; format?: string }>;
  variants: ProductVariantData[];
  model3d: {
    modelUrl: string;
    posterImageUrl: string | null;
    altDescription: string;
  } | null;
}

interface RecentItem {
  slug: string;
  name: string;
  pricePaise: number;
  imageUrl: string;
}

interface AccordionSection {
  id: string;
  title: string;
  summary?: string;
  content: React.ReactNode;
}

function getSwatchStyle(params: {
  primaryHex?: string | null;
  secondaryHex?: string | null;
  isDualTone?: boolean;
  isMulticolour?: boolean;
}): React.CSSProperties {
  if (params.isMulticolour) {
    return {
      background:
        "conic-gradient(from 45deg, #9E1B32, #D4A373, #1D5E46, #213B73, #D66D75, #9E1B32)",
    };
  }
  if (params.isDualTone && params.primaryHex && params.secondaryHex) {
    return {
      background: `linear-gradient(135deg, ${params.primaryHex} 50%, ${params.secondaryHex} 50%)`,
    };
  }
  return {
    backgroundColor: params.primaryHex || "#C8A074",
  };
}

function pickSpecEntries(
  source: Record<string, string>,
  keywords: string[]
): Array<[string, string]> {
  return Object.entries(source).filter(([k, v]) => {
    if (!v || !String(v).trim()) return false;
    const lower = k.toLowerCase();
    return keywords.some((kw) => lower.includes(kw));
  });
}

export function ProductDetailView({
  product,
  related,
  whatsappNumber,
  defaultEnquiryTemplate,
}: {
  product: ProductDetailData;
  related: ProductCardData[];
  whatsappNumber: string;
  defaultEnquiryTemplate: string;
}) {
  const [selectedVariantId, setSelectedVariantId] = useState<string>(
    product.variants[0]?.id ?? ""
  );
  const [quantity, setQuantity] = useState<number>(1);
  const [activeImageIdx, setActiveImageIdx] = useState<number>(0);
  const [viewMode, setViewMode] = useState<"GALLERY" | "3D">("GALLERY");
  const [copiedShare, setCopiedShare] = useState(false);
  const [savedPhotoNotice, setSavedPhotoNotice] = useState(false);
  const [recentlyViewed, setRecentlyViewed] = useState<RecentItem[]>([]);
  const [stickyBarVisible, setStickyBarVisible] = useState(false);
  const [openSectionIds, setOpenSectionIds] = useState<Record<string, boolean>>({
    description: true,
  });

  const primaryCtaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = primaryCtaRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setStickyBarVisible(!entry.isIntersecting);
        }
      },
      { threshold: 0.05 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) ?? product.variants[0] ?? null;
  const unitPricePaise =
    activeVariant?.priceOverridePaise ?? product.basePricePaise;
  const indicativeTotalPaise = unitPricePaise * quantity;

  const images = useMemo(
    () =>
      product.images.length > 0
        ? product.images
        : [
            {
              id: "fallback",
              secureUrl: "/images/hero-bridal-atelier.svg",
              altText: product.name,
              format: "svg",
            },
          ],
    [product.images, product.name]
  );

  const stillImages = useMemo(
    () => images.filter((m) => !isVideoMedia(m.secureUrl, m.format)),
    [images]
  );

  const firstStillImage = stillImages[0] ?? images[0]!;
  const activeImage = images[activeImageIdx] ?? images[0]!;
  const activeIsVideo = isVideoMedia(activeImage.secureUrl, activeImage.format);
  const rawEnquiryPhoto =
    (!activeIsVideo ? activeImage.secureUrl : null) ??
    activeVariant?.attributes?.imageUrl?.trim() ??
    firstStillImage.secureUrl;
  const enquiryPhotoUrl = buildCloudinaryUrl(rawEnquiryPhoto, 800, "4:5");
  const displaySku = activeVariant?.sku ?? product.attributes?.SKU ?? null;
  const savingsPct =
    product.originalPricePaise && product.originalPricePaise > unitPricePaise
      ? Math.round(
          ((product.originalPricePaise - unitPricePaise) / product.originalPricePaise) * 100
        )
      : null;

  const handleSelectVariant = (variant: ProductVariantData, variantIdx: number) => {
    setSelectedVariantId(variant.id);
    setViewMode("GALLERY");

    const linkedUrl = variant.attributes?.imageUrl?.trim();
    if (linkedUrl) {
      const exactIdx = images.findIndex((img) => img.secureUrl === linkedUrl);
      if (exactIdx >= 0) {
        setActiveImageIdx(exactIdx);
        return;
      }
    }

    const stillIndices = images
      .map((img, idx) => (!isVideoMedia(img.secureUrl, img.format) ? idx : -1))
      .filter((idx) => idx >= 0);

    if (stillIndices.length > 0) {
      setActiveImageIdx(stillIndices[variantIdx % stillIndices.length]!);
    }
  };

  useEffect(() => {
    trackAnalyticsClient({
      eventType: "PRODUCT_VIEW",
      productId: product.id,
      categoryId: product.category.id,
    });

    const params = new URLSearchParams(window.location.search);
    if (params.get("utm_campaign")) {
      trackAnalyticsClient({
        eventType: "CAMPAIGN_REFERRAL",
        productId: product.id,
        campaignId: params.get("utm_campaign"),
      });
    }

    try {
      const storageKey = "yb_recently_viewed_v1";
      const raw = window.localStorage.getItem(storageKey);
      const parsed: RecentItem[] = raw ? JSON.parse(raw) : [];
      const currentEntry: RecentItem = {
        slug: product.slug,
        name: product.name,
        pricePaise: product.basePricePaise,
        imageUrl: firstStillImage.secureUrl,
      };
      const updated = [
        currentEntry,
        ...parsed.filter((item) => item.slug !== product.slug),
      ].slice(0, 5);
      window.localStorage.setItem(storageKey, JSON.stringify(updated));
      setRecentlyViewed(updated.filter((item) => item.slug !== product.slug));
    } catch {
      // Ignore storage errors
    }
  }, [
    product.id,
    product.slug,
    product.name,
    product.basePricePaise,
    product.category.id,
    firstStillImage.secureUrl,
  ]);

  const handleShare = async () => {
    trackAnalyticsClient({ eventType: "PRODUCT_SHARE", productId: product.id });
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: product.name, text: product.shortDescription, url });
        return;
      } catch {
        // Fallback to clipboard copy
      }
    }
    await navigator.clipboard?.writeText(url);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  };

  const handleSavePhoto = async () => {
    const shareUrl = buildCloudinaryShareJpgUrl(rawEnquiryPhoto, 800);
    const saved = await downloadProductPhotoFile(shareUrl, `${product.slug}.jpg`);
    if (saved) {
      setSavedPhotoNotice(true);
      setTimeout(() => setSavedPhotoNotice(false), 2500);
    }
  };

  const toggleSection = (id: string) => {
    setOpenSectionIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Build factual accordion sections purely from actual product fields
  const accordionSections = useMemo<AccordionSection[]>(() => {
    const sections: AccordionSection[] = [];
    const specs = product.specifications ?? {};
    const attrs = product.attributes ?? {};

    if (product.fullDescription?.trim() || product.shortDescription?.trim()) {
      sections.push({
        id: "description",
        title: "Product Description",
        content: (
          <div className="space-y-2.5 text-sm text-[#44403C] leading-relaxed">
            {product.fullDescription?.trim() ? <p>{product.fullDescription}</p> : null}
            {product.shortDescription?.trim() &&
            product.shortDescription.trim() !== product.fullDescription?.trim() ? (
              <p className="text-xs text-[#78716C]">{product.shortDescription}</p>
            ) : null}
          </div>
        ),
      });
    }

    const fabricSpecRows = [
      ...pickSpecEntries(specs, ["fabric", "material", "weave", "lining"]),
      ...pickSpecEntries(attrs, ["fabric", "material", "weave"]),
    ];
    const fabricList = [
      ...(product.fabrics ?? []),
      ...fabricSpecRows.map(([k, v]) => `${k}: ${v}`),
    ];
    const uniqueFabrics = Array.from(new Set(fabricList.filter(Boolean)));
    if (uniqueFabrics.length > 0) {
      sections.push({
        id: "fabrics",
        title: "Fabric & Materials",
        summary: uniqueFabrics.slice(0, 2).join(" · "),
        content: (
          <div className="flex flex-wrap gap-2">
            {uniqueFabrics.map((item) => (
              <span
                key={item}
                className="px-2.5 py-1 text-xs bg-[#F5F1EB] border border-[#E7E1D8] text-[#2C1810]"
              >
                {item}
              </span>
            ))}
          </div>
        ),
      });
    }

    const craftSpecs = [
      ...pickSpecEntries(specs, ["embroider", "craft", "work", "zari", "motif"]),
      ...pickSpecEntries(attrs, ["embroider", "craft", "work"]),
    ];
    const craftTechniques = product.embroideryTechniques ?? [];
    const motifs = product.motifs ?? [];
    if (
      craftTechniques.length > 0 ||
      motifs.length > 0 ||
      product.embellishmentLevel ||
      craftSpecs.length > 0
    ) {
      sections.push({
        id: "craftsmanship",
        title: "Embroidery & Craftsmanship",
        summary: craftTechniques.slice(0, 2).join(", ") || product.embellishmentLevel || undefined,
        content: (
          <div className="space-y-3 text-sm text-[#44403C]">
            {craftTechniques.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {craftTechniques.map((tech) => (
                  <span
                    key={tech}
                    className="px-2.5 py-1 text-xs bg-[#FAF6F0] border border-[#E7E1D8] text-[#2C1810]"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            ) : null}
            <dl className="divide-y divide-[#F3EFE9] text-xs sm:text-sm">
              {product.embellishmentLevel ? (
                <div className="py-1.5 flex justify-between gap-4">
                  <dt className="text-[#78716C]">Embellishment</dt>
                  <dd className="text-[#1C1917] font-medium capitalize text-right">
                    {product.embellishmentLevel}
                  </dd>
                </div>
              ) : null}
              {motifs.length > 0 ? (
                <div className="py-1.5 flex justify-between gap-4">
                  <dt className="text-[#78716C]">Motifs</dt>
                  <dd className="text-[#1C1917] font-medium text-right">{motifs.join(", ")}</dd>
                </div>
              ) : null}
              {craftSpecs.map(([k, v]) => (
                <div key={k} className="py-1.5 flex justify-between gap-4">
                  <dt className="text-[#78716C]">{k}</dt>
                  <dd className="text-[#1C1917] font-medium text-right">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        ),
      });
    }

    const designRows: Array<[string, string]> = [];
    if (product.primaryShade) designRows.push(["Primary Shade", product.primaryShade]);
    if (product.secondaryShade) designRows.push(["Secondary Shade", product.secondaryShade]);
    if (product.primaryColorFamily) designRows.push(["Colour Family", product.primaryColorFamily]);
    if (product.metallicAccent) designRows.push(["Metallic Accent", product.metallicAccent]);
    if (product.paletteTone) designRows.push(["Palette Tone", product.paletteTone]);
    if (product.silhouette) designRows.push(["Silhouette", product.silhouette]);
    if (product.neckline) designRows.push(["Neckline", product.neckline]);
    if (product.sleeveStyle) designRows.push(["Sleeve Style", product.sleeveStyle]);
    if (product.borderStyle) designRows.push(["Border Finish", product.borderStyle]);
    if (product.occasions && product.occasions.length > 0) {
      designRows.push(["Occasions", product.occasions.join(", ")]);
    }
    if (product.styles && product.styles.length > 0) {
      designRows.push(["Style", product.styles.join(", ")]);
    }
    if (attrs.Color && !product.primaryShade) {
      designRows.push(["Colour", attrs.Color]);
    }

    if (designRows.length > 0) {
      sections.push({
        id: "design",
        title: "Colour & Design Details",
        summary: product.primaryShade || attrs.Color || undefined,
        content: (
          <dl className="divide-y divide-[#F3EFE9] text-xs sm:text-sm">
            {designRows.map(([k, v]) => (
              <div key={k} className="py-1.5 flex justify-between gap-4">
                <dt className="text-[#78716C]">{k}</dt>
                <dd className="text-[#1C1917] font-medium text-right">{v}</dd>
              </div>
            ))}
          </dl>
        ),
      });
    }

    const dimensionRows = [
      ...pickSpecEntries(specs, [
        "size",
        "dimension",
        "length",
        "height",
        "width",
        "dupatta",
        "blouse",
        "flare",
        "fit",
      ]),
      ...pickSpecEntries(attrs, ["size", "dimension", "fit"]),
    ];
    if (dimensionRows.length > 0) {
      sections.push({
        id: "sizing",
        title: "Dimensions & Sizing",
        content: (
          <dl className="divide-y divide-[#F3EFE9] text-xs sm:text-sm">
            {dimensionRows.map(([k, v]) => (
              <div key={k} className="py-1.5 flex justify-between gap-4">
                <dt className="text-[#78716C]">{k}</dt>
                <dd className="text-[#1C1917] font-medium text-right">{v}</dd>
              </div>
            ))}
          </dl>
        ),
      });
    }

    const customSpecs = [
      ...pickSpecEntries(specs, ["custom", "bespoke", "alteration", "tailor"]),
      ...pickSpecEntries(attrs, ["custom", "bespoke"]),
    ];
    if (customSpecs.length > 0 || product.customizationAvailable) {
      sections.push({
        id: "customization",
        title: "Customization Options",
        content: (
          <div className="space-y-2 text-xs sm:text-sm text-[#44403C] leading-relaxed">
            {product.customizationAvailable ? (
              <p>
                Available for custom sizing and atelier fitting consultation via WhatsApp before order confirmation.
              </p>
            ) : null}
            {customSpecs.length > 0 ? (
              <dl className="divide-y divide-[#F3EFE9]">
                {customSpecs.map(([k, v]) => (
                  <div key={k} className="py-1.5 flex justify-between gap-4">
                    <dt className="text-[#78716C]">{k}</dt>
                    <dd className="text-[#1C1917] font-medium text-right">{v}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </div>
        ),
      });
    }

    const careRows = [
      ...pickSpecEntries(specs, ["care", "clean", "wash", "storage"]),
      ...pickSpecEntries(attrs, ["care", "clean"]),
    ];
    if (careRows.length > 0) {
      sections.push({
        id: "care",
        title: "Care Instructions",
        content: (
          <dl className="divide-y divide-[#F3EFE9] text-xs sm:text-sm">
            {careRows.map(([k, v]) => (
              <div key={k} className="py-1.5 flex justify-between gap-4">
                <dt className="text-[#78716C]">{k}</dt>
                <dd className="text-[#1C1917] font-medium text-right">{v}</dd>
              </div>
            ))}
          </dl>
        ),
      });
    }

    const excludedKeys = new Set(
      [...fabricSpecRows, ...craftSpecs, ...dimensionRows, ...customSpecs, ...careRows].map(
        ([k]) => k
      )
    );
    const remainingSpecs = Object.entries(specs).filter(
      ([k, v]) => Boolean(v) && !excludedKeys.has(k)
    );
    if (remainingSpecs.length > 0) {
      sections.push({
        id: "specifications",
        title: "Additional Specifications",
        content: (
          <dl className="divide-y divide-[#F3EFE9] text-xs sm:text-sm">
            {remainingSpecs.map(([k, v]) => (
              <div key={k} className="py-1.5 flex justify-between gap-4">
                <dt className="text-[#78716C]">{k}</dt>
                <dd className="text-[#1C1917] font-medium text-right">{v}</dd>
              </div>
            ))}
          </dl>
        ),
      });
    }

    sections.push({
      id: "ordering",
      title: "WhatsApp Ordering Process",
      content: (
        <ol className="space-y-2 text-xs sm:text-sm text-[#44403C] list-decimal list-inside leading-relaxed">
          <li>Select your preferred option and quantity, then tap Order on WhatsApp.</li>
          <li>Review the pre-filled enquiry message prepared with your chosen piece and photo.</li>
          <li>Our stylist team confirms availability, custom measurements, delivery timelines, and direct payment arrangements on WhatsApp.</li>
        </ol>
      ),
    });

    return sections;
  }, [product]);

  const primaryCollection = product.collections?.[0]?.collection ?? null;
  const variantColorLabel =
    activeVariant?.attributes?.Color?.trim() ||
    activeVariant?.attributes?.color?.trim() ||
    activeVariant?.attributes?.shade?.trim() ||
    null;
  const variantColorHex =
    activeVariant?.attributes?.colorHex?.trim() ||
    activeVariant?.attributes?.hex?.trim() ||
    null;
  const primaryColorLabel =
    variantColorLabel || product.primaryShade || product.attributes?.Color || null;
  const activePrimaryHex = variantColorHex || product.primaryColorHex || null;
  const showProductSecondary = !variantColorLabel;
  const hasSwatchInfo = Boolean(
    primaryColorLabel ||
      activePrimaryHex ||
      (showProductSecondary && (product.secondaryColorHex || product.isMulticolour))
  );

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 py-5 sm:py-8 lg:py-10 pb-28 lg:pb-16">
      <nav
        aria-label="Breadcrumb"
        className="text-xs text-[#78716C] mb-4 sm:mb-6 flex items-center gap-1.5 sm:gap-2 min-w-0"
      >
        <Link href="/" className="hover:text-[#1C1917] shrink-0 whitespace-nowrap">
          Home
        </Link>
        <span className="shrink-0">/</span>
        <Link
          href={`/categories/${product.category.slug}`}
          className="hover:text-[#1C1917] shrink-0 whitespace-nowrap"
        >
          {product.category.name}
        </Link>
        <span className="shrink-0">/</span>
        <span className="text-[#1C1917] font-medium truncate min-w-0 flex-1">
          {product.name}
        </span>
      </nav>

      {/* Balanced 52% Gallery / 48% Information Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,52fr)_minmax(0,48fr)] gap-6 lg:gap-10 xl:gap-12 items-start">
        <ProductGallery
          productName={product.name}
          images={images}
          activeImageIdx={activeImageIdx}
          onSelectImageIdx={setActiveImageIdx}
          viewMode={viewMode}
          onChangeViewMode={setViewMode}
          model3d={product.model3d}
        />

        {/* Compact Luxury Product Information Panel */}
        <div className="lg:sticky lg:top-24 space-y-5">
          {/* Category, Collection, Share & Save Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-[#E7E1D8]">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <Link
                href={`/categories/${product.category.slug}`}
                className="text-[11px] uppercase tracking-[0.18em] text-[var(--brand-accent)] font-semibold hover:underline"
              >
                {product.category.name}
              </Link>
              {primaryCollection ? (
                <>
                  <span className="text-[#C8B9A6]">·</span>
                  <Link
                    href={`/collections/${primaryCollection.slug}`}
                    className="text-[11px] uppercase tracking-[0.14em] text-[#57534E] hover:text-[#1C1917] truncate"
                  >
                    {primaryCollection.name}
                  </Link>
                </>
              ) : null}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleSavePhoto}
                aria-label="Save product image"
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-[#E7E1D8] bg-white text-[#57534E] hover:text-[#1C1917] hover:border-[#A67C52] transition-colors"
              >
                {savedPhotoNotice ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Saved</span>
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" />
                    <span>Save Image</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleShare}
                aria-label="Share product"
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-[#E7E1D8] bg-white text-[#57534E] hover:text-[#1C1917] hover:border-[#A67C52] transition-colors"
              >
                {copiedShare ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Title, SKU & Price */}
          <div className="space-y-2">
            <h1 className="font-editorial text-2xl sm:text-3xl lg:text-[2.1rem] font-medium text-[#1C1917] leading-[1.15]">
              {product.name}
            </h1>

            <div className="flex flex-wrap items-baseline gap-2.5">
              <span className="text-xl sm:text-2xl font-semibold text-[#1C1917]">
                {formatINR(unitPricePaise)}
              </span>
              {product.originalPricePaise && product.originalPricePaise > unitPricePaise ? (
                <span className="text-sm text-[#78716C] line-through">
                  {formatINR(product.originalPricePaise)}
                </span>
              ) : null}
              {savingsPct ? (
                <span className="px-2 py-0.5 text-[10px] uppercase tracking-[0.14em] font-semibold bg-[#FAF5EC] border border-[#DFC9A6] text-[#7B5228]">
                  Save {savingsPct}%
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#78716C]">
              {displaySku ? <span>Reference Code: {displaySku}</span> : null}
              {hasSwatchInfo ? (
                <span className="inline-flex items-center gap-1.5 text-[#44403C]">
                  <span
                    aria-hidden="true"
                    style={getSwatchStyle({
                      primaryHex: activePrimaryHex,
                      secondaryHex: showProductSecondary ? product.secondaryColorHex : null,
                      isDualTone: showProductSecondary ? product.isDualTone : false,
                      isMulticolour: showProductSecondary ? product.isMulticolour : false,
                    })}
                    className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                  />
                  <span>
                    {primaryColorLabel || product.primaryColorFamily || "Atelier Shade"}
                    {showProductSecondary && product.secondaryShade
                      ? ` & ${product.secondaryShade}`
                      : ""}
                  </span>
                </span>
              ) : null}
            </div>
          </div>

          {/* Compact Option / Variant Selector */}
          {product.variants.length > 0 ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[11px] uppercase tracking-[0.16em] text-[#57534E] font-semibold">
                  Select Option
                </label>
                {activeVariant ? (
                  <span className="text-xs text-[#78716C] truncate max-w-[60%]">
                    {activeVariant.name}
                  </span>
                ) : null}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {product.variants.map((v, vIdx) => {
                  const selected = v.id === activeVariant?.id;
                  const optionPricePaise = v.priceOverridePaise ?? product.basePricePaise;
                  const linkedUrl = v.attributes?.imageUrl?.trim();
                  const optionThumbUrl =
                    linkedUrl ||
                    stillImages[vIdx % Math.max(1, stillImages.length)]?.secureUrl;
                  const variantHex = v.attributes?.colorHex || v.attributes?.hex;

                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => handleSelectVariant(v, vIdx)}
                      aria-pressed={selected}
                      className={`text-left px-2.5 py-2 border transition-[transform,background-color,border-color,box-shadow] duration-150 ease-out active:scale-[0.985] flex items-center gap-2.5 ${
                        selected
                          ? "border-[#A67C52] ring-1 ring-[#A67C52] bg-[#FAF6F0] text-[#1C1917]"
                          : "border-[#E7E1D8] bg-white text-[#1C1917] hover:border-[#C8B9A6]"
                      }`}
                    >
                      {optionThumbUrl ? (
                        <img
                          src={buildCloudinaryUrl(optionThumbUrl, 400, "4:5")}
                          alt=""
                          aria-hidden="true"
                          className="w-9 h-10 object-cover shrink-0 border border-[#E7E1D8] bg-[#F4EFE7]"
                        />
                      ) : variantHex ? (
                        <span
                          aria-hidden="true"
                          style={{ backgroundColor: variantHex }}
                          className="w-6 h-6 rounded-full shrink-0 border border-black/15"
                        />
                      ) : null}
                      <div className="min-w-0 flex-1">
                        <span className="text-xs font-medium block leading-snug truncate">
                          {v.name}
                        </span>
                        <span className="text-xs font-semibold text-[#57534E] block mt-0.5 tabular-nums">
                          {formatINR(optionPricePaise)}
                        </span>
                      </div>
                      {selected ? (
                        <span
                          aria-hidden="true"
                          className="w-2 h-2 rounded-full bg-[#A67C52] shrink-0"
                        />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* Compact Quantity & Indicative Total */}
          <div className="flex items-center justify-between gap-4 py-2.5 px-3 bg-[#FAF8F5] border border-[#E7E1D8]">
            <div>
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#57534E] font-semibold">
                Requested Quantity
              </p>
              <p className="text-xs text-[#78716C] mt-0.5">
                Indicative total:{" "}
                <span className="font-semibold text-[#1C1917] tabular-nums">
                  {formatINR(indicativeTotalPaise)}
                </span>
              </p>
            </div>
            <div className="inline-flex items-center border border-[#E7E1D8] bg-white">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease requested quantity"
                className="p-2 hover:bg-[#F3EFE9] transition-colors"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="px-3.5 text-sm font-semibold min-w-[2.25rem] text-center tabular-nums">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(25, q + 1))}
                aria-label="Increase requested quantity"
                className="p-2 hover:bg-[#F3EFE9] transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Primary WhatsApp Actions */}
          <div ref={primaryCtaRef} className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <WhatsAppOrderButton
                whatsappNumber={whatsappNumber}
                productId={product.id}
                productName={product.name}
                productSlug={product.slug}
                productCode={displaySku ?? product.slug.toUpperCase()}
                variantId={activeVariant?.id}
                variantLabel={activeVariant?.name}
                quantity={quantity}
                unitPricePaise={unitPricePaise}
                productImageUrl={enquiryPhotoUrl}
                introTemplate={defaultEnquiryTemplate}
                mode="order"
                className="w-full py-3.5 px-5 bg-[#2C1810] hover:bg-[#1C1917] text-white text-sm tracking-wide"
              />
              <WhatsAppOrderButton
                whatsappNumber={whatsappNumber}
                productId={product.id}
                productName={product.name}
                productSlug={product.slug}
                variantId={activeVariant?.id}
                variantLabel={activeVariant?.name}
                quantity={quantity}
                unitPricePaise={unitPricePaise}
                productImageUrl={enquiryPhotoUrl}
                mode="question"
                className="w-full py-3.5 px-5 border border-[#2C1810] text-[#2C1810] hover:bg-[#F3EFE9] text-sm"
              />
            </div>

            <WhatsAppOrderButton
              whatsappNumber={whatsappNumber}
              productId={product.id}
              productName={product.name}
              productSlug={product.slug}
              productCode={displaySku ?? product.slug.toUpperCase()}
              variantId={activeVariant?.id}
              variantLabel={activeVariant?.name}
              quantity={quantity}
              unitPricePaise={unitPricePaise}
              productImageUrl={enquiryPhotoUrl}
              introTemplate={defaultEnquiryTemplate}
              mode="order"
              showPhotoActions
              onlyPhotoActions
            />

            <p className="text-[11px] text-[#78716C] leading-relaxed">
              Opening WhatsApp prepares your pre-filled enquiry — our stylists confirm piece availability, bespoke measurements, and delivery details directly.
            </p>
          </div>

          {/* Expandable Atelier Details Accordion */}
          <div className="border-t border-[#E7E1D8] divide-y divide-[#E7E1D8]">
            {accordionSections.map((section) => {
              const isOpen = Boolean(openSectionIds[section.id]);
              return (
                <div key={section.id}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleSection(section.id)}
                    className="w-full py-3.5 flex items-center justify-between gap-3 text-left group"
                  >
                    <div className="min-w-0 flex items-baseline gap-2.5">
                      <span className="text-xs uppercase tracking-[0.16em] font-semibold text-[#2C1810] group-hover:text-[#A67C52] transition-colors">
                        {section.title}
                      </span>
                      {!isOpen && section.summary ? (
                        <span className="text-xs text-[#78716C] truncate max-w-[180px] sm:max-w-[240px]">
                          {section.summary}
                        </span>
                      ) : null}
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 text-[#78716C] shrink-0 transition-transform duration-150 ${
                        isOpen ? "rotate-180 text-[#2C1810]" : ""
                      }`}
                    />
                  </button>
                  {isOpen ? <div className="pb-4">{section.content}</div> : null}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Related Products Carousel */}
      {related.length > 0 ? (
        <section className="mt-16 sm:mt-20 pt-10 sm:pt-12 border-t border-[#E7E1D8]">
          <h2 className="font-editorial text-2xl sm:text-3xl text-[#1C1917] mb-6">
            Complementary Pieces
          </h2>
          <InfiniteCarousel
            label="Complementary Pieces"
            mode="snap"
            direction="left"
            autoPlayMs={4200}
            itemClassName="w-[78cqw] sm:w-[45cqw] lg:w-[26.5cqw] shrink-0"
          >
            {related.map((item) => (
              <ProductCard key={item.id} product={item} eager />
            ))}
          </InfiniteCarousel>
        </section>
      ) : null}

      {/* Recently Viewed (lightweight localStorage) */}
      {recentlyViewed.length > 0 ? (
        <section className="mt-14 pt-10 border-t border-[#E7E1D8]">
          <h2 className="font-editorial text-2xl text-[#1C1917] mb-6">
            Recently Viewed
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            {recentlyViewed.map((rv) => (
              <Link
                key={rv.slug}
                href={`/products/${rv.slug}`}
                className="group bg-white border border-[#E7E1D8] p-2.5 sm:p-3 flex items-center gap-3 hover:border-[#A67C52] transition-colors"
              >
                <img
                  src={buildCloudinaryUrl(rv.imageUrl, 400)}
                  alt={rv.name}
                  className="w-12 h-14 object-contain shrink-0 bg-[#F4EFE7]"
                />
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-medium text-[#1C1917] truncate">
                    {rv.name}
                  </p>
                  <p className="text-xs text-[#78716C] tabular-nums">
                    {formatINR(rv.pricePaise)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* Compact Sticky Mobile WhatsApp Enquiry Bar */}
      {stickyBarVisible ? (
        <div
          data-testid="pdp-mobile-sticky-bar"
          className="fixed bottom-0 inset-x-0 z-30 lg:hidden bg-white/95 backdrop-blur-md border-t border-[#E7E1D8] px-4 py-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] flex items-center justify-between gap-3 shadow-lg animate-card-enter"
        >
          <div className="min-w-0 flex-1">
            <p className="text-[11px] text-[#78716C] truncate">
              {activeVariant ? `${product.name} · ${activeVariant.name}` : product.name}
            </p>
            <p className="text-sm font-semibold text-[#1C1917] tabular-nums">
              {formatINR(indicativeTotalPaise)}
            </p>
          </div>
          <WhatsAppOrderButton
            whatsappNumber={whatsappNumber}
            productId={product.id}
            productName={product.name}
            productSlug={product.slug}
            productCode={displaySku ?? product.slug.toUpperCase()}
            variantId={activeVariant?.id}
            variantLabel={activeVariant?.name}
            quantity={quantity}
            unitPricePaise={unitPricePaise}
            productImageUrl={enquiryPhotoUrl}
            introTemplate={defaultEnquiryTemplate}
            mode="order"
            className="px-4 py-2.5 bg-[#2C1810] text-white text-xs uppercase tracking-wider shrink-0"
          />
        </div>
      ) : null}
    </div>
  );
}
