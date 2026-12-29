"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Share2, Minus, Plus, ZoomIn, X, Sparkles, Play, ChevronLeft, ChevronRight } from "lucide-react";
import {
  buildCloudinaryUrl,
  buildCloudinaryVideoPosterUrl,
  buildCloudinaryVideoUrl,
  formatINR,
  isVideoMedia,
} from "@repo/utils";
import { WhatsAppOrderButton } from "@/components/whatsapp/WhatsAppOrderButton";
import { Product3DShowcase } from "@/components/three/Product3DShowcase";
import { InfiniteCarousel } from "@/components/ui/InfiniteCarousel";
import { ProductCard, type ProductCardData } from "./ProductCard";
import { trackAnalyticsClient } from "@/lib/analytics-client";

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
  attributes: Record<string, string>;
  specifications: Record<string, string>;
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
  const [zoomOpen, setZoomOpen] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);
  const [recentlyViewed, setRecentlyViewed] = useState<RecentItem[]>([]);
  const [stickyBarVisible, setStickyBarVisible] = useState(false);
  const primaryCtaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = primaryCtaRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setStickyBarVisible(!entry.isIntersecting && entry.boundingClientRect.top < 0);
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) ?? product.variants[0] ?? null;
  const unitPricePaise =
    activeVariant?.priceOverridePaise ?? product.basePricePaise;
  const indicativeTotalPaise = unitPricePaise * quantity;

  const images =
    product.images.length > 0
      ? product.images
      : [
          {
            id: "fallback",
            secureUrl: "/images/hero-bridal-atelier.svg",
            altText: product.name,
            format: "svg",
          },
        ];

  const firstStillImage =
    images.find((m) => !isVideoMedia(m.secureUrl, m.format)) ?? images[0]!;
  const activeImage = images[activeImageIdx] ?? images[0]!;
  const activeIsVideo = isVideoMedia(activeImage.secureUrl, activeImage.format);
  const rawEnquiryPhoto =
    (!activeIsVideo ? activeImage.secureUrl : null) ??
    activeVariant?.attributes?.imageUrl?.trim() ??
    firstStillImage.secureUrl;
  const enquiryPhotoUrl = buildCloudinaryUrl(rawEnquiryPhoto, 800, "4:5");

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
  }, [product.id, product.slug, product.name, product.basePricePaise, product.category.id, firstStillImage.secureUrl]);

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

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-12 pb-28 lg:pb-16">
      <nav aria-label="Breadcrumb" className="text-xs text-[#78716C] mb-5 sm:mb-6 flex items-center gap-1.5 sm:gap-2 min-w-0">
        <Link href="/" className="hover:text-[#1C1917] shrink-0 whitespace-nowrap">
          Home
        </Link>
        <span className="shrink-0">/</span>
        <Link href={`/categories/${product.category.slug}`} className="hover:text-[#1C1917] shrink-0 whitespace-nowrap">
          {product.category.name}
        </Link>
        <span className="shrink-0">/</span>
        <span className="text-[#1C1917] font-medium truncate min-w-0 flex-1">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14">
        {/* Media Column */}
        <div className="lg:col-span-7 space-y-4">
          {product.model3d ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setViewMode("GALLERY")}
                className={`px-3.5 py-1.5 text-xs uppercase tracking-wider border ${
                  viewMode === "GALLERY"
                    ? "bg-[#2C1810] text-white border-[#2C1810]"
                    : "bg-white text-[#57534E] border-[#E7E1D8]"
                }`}
              >
                Editorial Photos
              </button>
              <button
                type="button"
                onClick={() => setViewMode("3D")}
                className={`px-3.5 py-1.5 text-xs uppercase tracking-wider border inline-flex items-center gap-1.5 ${
                  viewMode === "3D"
                    ? "bg-[#2C1810] text-white border-[#2C1810]"
                    : "bg-white text-[#57534E] border-[#E7E1D8]"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-[#A67C52]" />
                Interactive 3D View
              </button>
            </div>
          ) : null}

          {viewMode === "3D" && product.model3d ? (
            <Product3DShowcase
              modelUrl={product.model3d.modelUrl}
              posterUrl={
                product.model3d.posterImageUrl ||
                buildCloudinaryUrl(firstStillImage.secureUrl, 1200)
              }
              altText={product.model3d.altDescription || product.name}
              className="aspect-[4/5] w-full"
            />
          ) : activeIsVideo ? (
            <div
              key={`video-${activeImage.id}`}
              className="relative aspect-[4/5] bg-[#1C1917] border border-[#E7E1D8] overflow-hidden group animate-media-reveal"
            >
              <video
                key={activeImage.secureUrl}
                src={buildCloudinaryVideoUrl(activeImage.secureUrl)}
                poster={buildCloudinaryVideoPosterUrl(activeImage.secureUrl, 1200)}
                controls
                playsInline
                muted
                loop
                autoPlay
                className="w-full h-full object-cover"
              />
              <span className="absolute top-4 left-4 bg-[#2C1810]/85 text-[#FAF8F5] backdrop-blur-sm px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] inline-flex items-center gap-1.5">
                <Play className="w-3 h-3 fill-current" />
                Showcase Video
              </span>
              {images.length > 1 ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveImageIdx((prev) => (prev - 1 + images.length) % images.length)
                    }
                    aria-label="Previous gallery media"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#1C1917] flex items-center justify-center shadow"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveImageIdx((prev) => (prev + 1) % images.length)}
                    aria-label="Next gallery media"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#1C1917] flex items-center justify-center shadow"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              ) : null}
            </div>
          ) : (
            <div
              key={`img-${activeImage.id}`}
              className="relative aspect-[4/5] bg-[#F3EFE9] border border-[#E7E1D8] overflow-hidden group animate-media-reveal"
            >
              <img
                src={buildCloudinaryUrl(activeImage.secureUrl, 1200, "4:5")}
                alt={activeImage.altText || product.name}
                className="w-full h-full object-cover"
              />
              {images.length > 1 ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveImageIdx((prev) => (prev - 1 + images.length) % images.length)
                    }
                    aria-label="Previous gallery media"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#1C1917] flex items-center justify-center shadow opacity-85 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveImageIdx((prev) => (prev + 1) % images.length)}
                    aria-label="Next gallery media"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#1C1917] flex items-center justify-center shadow opacity-85 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              ) : null}
              <button
                type="button"
                onClick={() => setZoomOpen(true)}
                aria-label="Zoom product image"
                className="absolute bottom-4 right-4 bg-white/90 backdrop-blur px-3 py-2 text-xs uppercase tracking-wider inline-flex items-center gap-1.5 border border-[#E7E1D8] hover:bg-white"
              >
                <ZoomIn className="w-3.5 h-3.5" />
                Zoom
              </button>
            </div>
          )}

          {images.length > 1 ? (
            <div className="grid grid-cols-5 gap-2 sm:gap-3">
              {images.map((img, idx) => {
                const thumbIsVideo = isVideoMedia(img.secureUrl, img.format);
                return (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => {
                      setViewMode("GALLERY");
                      setActiveImageIdx(idx);
                    }}
                    aria-label={
                      thumbIsVideo
                        ? `Play ${product.name} video ${idx + 1}`
                        : `View ${product.name} image ${idx + 1}`
                    }
                    className={`relative aspect-[4/5] overflow-hidden border ${
                      activeImageIdx === idx && viewMode === "GALLERY"
                        ? "border-[#2C1810] ring-1 ring-[#2C1810]"
                        : "border-[#E7E1D8] opacity-75 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={buildCloudinaryUrl(img.secureUrl, 400, "4:5")}
                      alt={img.altText || `${product.name} view ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    {thumbIsVideo ? (
                      <span className="absolute inset-0 flex items-center justify-center bg-black/25">
                        <span className="w-7 h-7 rounded-full bg-white/90 text-[#2C1810] flex items-center justify-center shadow">
                          <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                        </span>
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        {/* Details & WhatsApp Conversion Column */}
        <div className="lg:col-span-5 space-y-7">
          <div className="space-y-3 border-b border-[#E7E1D8] pb-6">
            <div className="flex items-center justify-between gap-4">
              <span className="text-xs uppercase tracking-[0.18em] text-[var(--brand-accent)] font-semibold">
                {product.category.name}
              </span>
              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center gap-1.5 text-xs text-[#57534E] hover:text-[#1C1917]"
              >
                {copiedShare ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" /> Link Copied
                  </>
                ) : (
                  <>
                    <Share2 className="w-3.5 h-3.5" /> Share
                  </>
                )}
              </button>
            </div>

            <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#1C1917] leading-tight">
              {product.name}
            </h1>

            <div className="flex items-baseline gap-3 pt-1">
              <span className="text-2xl font-semibold text-[#1C1917]">
                {formatINR(unitPricePaise)}
              </span>
              {product.originalPricePaise && product.originalPricePaise > unitPricePaise ? (
                <span className="text-base text-[#78716C] line-through">
                  {formatINR(product.originalPricePaise)}
                </span>
              ) : null}
            </div>

            {activeVariant?.sku ? (
              <p className="text-xs text-[#78716C]">Reference Code: {activeVariant.sku}</p>
            ) : null}
          </div>

          <p className="text-sm sm:text-base text-[#44403C] leading-relaxed">
            {product.fullDescription}
          </p>

          {/* Variant Selector (NO inventory stock validation) */}
          {product.variants.length > 0 ? (
            <div className="space-y-3">
              <label className="text-xs uppercase tracking-[0.16em] text-[#57534E] font-semibold block">
                Select Option
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {product.variants.map((v, vIdx) => {
                  const selected = v.id === activeVariant?.id;
                  const optionPricePaise = v.priceOverridePaise ?? product.basePricePaise;
                  const linkedUrl = v.attributes?.imageUrl?.trim();
                  const stillPool = images.filter(
                    (img) => !isVideoMedia(img.secureUrl, img.format)
                  );
                  const optionThumbUrl =
                    linkedUrl ||
                    stillPool[vIdx % Math.max(1, stillPool.length)]?.secureUrl;

                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => handleSelectVariant(v, vIdx)}
                      className={`text-left px-3 py-2.5 border text-sm transition-[transform,background-color,border-color] duration-150 ease-out active:scale-[0.98] flex items-center gap-3 ${
                        selected
                          ? "border-[#2C1810] bg-[#2C1810] text-white"
                          : "border-[#E7E1D8] bg-white text-[#1C1917] hover:border-[#A67C52]"
                      }`}
                    >
                      {optionThumbUrl ? (
                        <img
                          src={buildCloudinaryUrl(optionThumbUrl, 400, "4:5")}
                          alt=""
                          aria-hidden="true"
                          className="w-10 h-12 object-cover shrink-0 border border-black/10 bg-[#F3EFE9]"
                        />
                      ) : null}
                      <div className="min-w-0 flex-1">
                        <span className="font-medium block leading-snug">{v.name}</span>
                        <span
                          className={`text-xs font-semibold block mt-0.5 ${
                            selected ? "text-[#E5C89B]" : "text-[#57534E]"
                          }`}
                        >
                          {formatINR(optionPricePaise)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* Requested Quantity Selector (enquiry quantity, not stock) */}
          <div className="flex items-center justify-between gap-4 py-3 border-y border-[#E7E1D8]">
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-[#57534E] font-semibold">
                Requested Quantity
              </p>
              <p className="text-xs text-[#78716C]">
                Indicative total: <span className="font-semibold text-[#1C1917]">{formatINR(indicativeTotalPaise)}</span>
              </p>
            </div>
            <div className="inline-flex items-center border border-[#E7E1D8] bg-white">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease requested quantity"
                className="p-2.5 hover:bg-[#F3EFE9]"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="px-4 text-sm font-semibold min-w-[2.5rem] text-center">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(25, q + 1))}
                aria-label="Increase requested quantity"
                className="p-2.5 hover:bg-[#F3EFE9]"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Primary WhatsApp Order & Enquiry CTAs */}
          <div ref={primaryCtaRef} className="space-y-3">
            <WhatsAppOrderButton
              whatsappNumber={whatsappNumber}
              productId={product.id}
              productName={product.name}
              productSlug={product.slug}
              productCode={activeVariant?.sku ?? product.slug.toUpperCase()}
              variantId={activeVariant?.id}
              variantLabel={activeVariant?.name}
              quantity={quantity}
              unitPricePaise={unitPricePaise}
              productImageUrl={enquiryPhotoUrl}
              introTemplate={defaultEnquiryTemplate}
              mode="order"
              showPhotoActions
              className="w-full py-4 px-6 bg-[#2C1810] hover:bg-[#1C1917] text-white text-sm tracking-wide"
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
              className="w-full py-3.5 px-6 border border-[#2C1810] text-[#2C1810] hover:bg-[#F3EFE9] text-sm"
            />
            <p className="text-xs text-[#78716C] leading-relaxed">
              Opening WhatsApp prepares your pre-filled enquiry — you review and send the message
              yourself. Final availability, custom sizing, delivery charges, and payment arrangements
              are confirmed directly by our stylist team.
            </p>
          </div>

          {/* Specifications */}
          {Object.keys(product.specifications).length > 0 ? (
            <div className="pt-4 border-t border-[#E7E1D8] space-y-3">
              <h2 className="text-xs uppercase tracking-[0.18em] text-[#57534E] font-semibold">
                Craft & Specifications
              </h2>
              <dl className="divide-y divide-[#F3EFE9] text-sm">
                {Object.entries(product.specifications).map(([key, val]) => (
                  <div key={key} className="py-2.5 flex justify-between gap-4">
                    <dt className="text-[#78716C]">{key}</dt>
                    <dd className="text-[#1C1917] font-medium text-right">{val}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : null}
        </div>
      </div>

      {/* Related Products Carousel */}
      {related.length > 0 ? (
        <section className="mt-20 pt-12 border-t border-[#E7E1D8]">
          <h2 className="font-editorial text-3xl text-[#1C1917] mb-6">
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
        <section className="mt-16 pt-10 border-t border-[#E7E1D8]">
          <h2 className="font-editorial text-2xl text-[#1C1917] mb-6">
            Recently Viewed
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {recentlyViewed.map((rv) => (
              <Link
                key={rv.slug}
                href={`/products/${rv.slug}`}
                className="group bg-white border border-[#E7E1D8] p-3 flex items-center gap-3 hover:border-[#A67C52]"
              >
                <img
                  src={buildCloudinaryUrl(rv.imageUrl, 400)}
                  alt={rv.name}
                  className="w-14 h-16 object-cover shrink-0 bg-[#F3EFE9]"
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#1C1917] truncate">{rv.name}</p>
                  <p className="text-xs text-[#78716C]">{formatINR(rv.pricePaise)}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* Sticky Mobile WhatsApp Enquiry Bar (shown only after scrolling past primary CTA) */}
      {stickyBarVisible ? (
        <div className="fixed bottom-0 inset-x-0 z-30 lg:hidden bg-white/95 backdrop-blur border-t border-[#E7E1D8] px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-center justify-between gap-3 shadow-lg animate-card-enter">
        <div>
          <p className="text-xs text-[#78716C] truncate max-w-[140px]">{product.name}</p>
          <p className="text-sm font-semibold text-[#1C1917]">{formatINR(indicativeTotalPaise)}</p>
        </div>
        <WhatsAppOrderButton
          whatsappNumber={whatsappNumber}
          productId={product.id}
          productName={product.name}
          productSlug={product.slug}
          productCode={activeVariant?.sku ?? product.slug.toUpperCase()}
          variantId={activeVariant?.id}
          variantLabel={activeVariant?.name}
          quantity={quantity}
          unitPricePaise={unitPricePaise}
          productImageUrl={enquiryPhotoUrl}
          introTemplate={defaultEnquiryTemplate}
          mode="order"
          className="px-5 py-2.5 bg-[#2C1810] text-white text-xs uppercase tracking-wider"
        />
        </div>
      ) : null}

      {/* Image Zoom Lightbox */}
      {zoomOpen && !activeIsVideo ? (
        <div
          className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 animate-media-reveal"
          role="dialog"
          aria-modal="true"
          aria-label="Zoomed product photograph"
          onClick={() => setZoomOpen(false)}
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            aria-label="Close zoom"
            className="absolute top-6 right-6 p-2 bg-white/10 text-white hover:bg-white/20"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={buildCloudinaryUrl(activeImage.secureUrl, 1200)}
            alt={activeImage.altText || product.name}
            className="max-h-[90vh] max-w-[90vw] object-contain"
          />
        </div>
      ) : null}
    </div>
  );
}
