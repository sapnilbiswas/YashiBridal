"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronLeft, ChevronRight, Play } from "lucide-react";
import { buildCloudinaryUrl, formatINR, isVideoMedia } from "@repo/utils";

export interface ProductCardData {
  id: string;
  slug: string;
  name: string;
  shortDescription: string;
  basePricePaise: number;
  originalPricePaise: number | null;
  category: { name: string; slug: string };
  images: Array<{ secureUrl: string; altText: string; format?: string }>;
  variants: Array<{ id: string; name: string }>;
}

export function ProductCard({
  product,
  eager = false,
  staggerIndex,
}: {
  product: ProductCardData;
  eager?: boolean;
  staggerIndex?: number;
}) {
  const stillImages = product.images.filter(
    (m) => !isVideoMedia(m.secureUrl, m.format)
  );
  const gallery =
    stillImages.length > 0
      ? stillImages
      : product.images.length > 0
        ? product.images
        : [{ secureUrl: "/images/hero-bridal-atelier.svg", altText: product.name }];

  const [imgIdx, setImgIdx] = useState(0);
  const [imgLoaded, setImgLoaded] = useState(true);
  const imgRef = useRef<HTMLImageElement>(null);

  const currentImg = gallery[imgIdx] ?? gallery[0]!;
  const hasVideo = product.images.some((m) => isVideoMedia(m.secureUrl, m.format));
  const imageSrc400 = buildCloudinaryUrl(currentImg.secureUrl, 400, "4:5");
  const imageSrc = buildCloudinaryUrl(currentImg.secureUrl, 800, "4:5");
  const imageSrcSet =
    imageSrc400 !== imageSrc ? `${imageSrc400} 400w, ${imageSrc} 800w` : undefined;

  useEffect(() => {
    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setImgLoaded(true);
    }
  }, [imageSrc]);

  const hasValidOriginal =
    product.originalPricePaise !== null &&
    product.originalPricePaise > product.basePricePaise;

  const stepPhoto = (e: React.MouseEvent, delta: -1 | 1) => {
    e.preventDefault();
    e.stopPropagation();
    setImgLoaded(false);
    setImgIdx((prev) => (prev + delta + gallery.length) % gallery.length);
  };

  // Cap per-card stagger delay to 30ms increments cleanly (<= 240ms total)
  const delayMs =
    typeof staggerIndex === "number" && staggerIndex > 0
      ? Math.min(staggerIndex, 10) * 24
      : 0;

  return (
    <article
      className={`group flex flex-col bg-white border border-[#E7E1D8] hover-lift ${
        typeof staggerIndex === "number" ? "animate-card-enter" : ""
      }`}
      style={delayMs > 0 ? { animationDelay: `${delayMs}ms` } : undefined}
    >
      <Link
        href={`/products/${product.slug}`}
        className="relative aspect-[4/5] overflow-hidden bg-[#EDE7DD] block"
      >
        {!imgLoaded ? (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[#EDE7DD] animate-skeleton-pulse"
          />
        ) : null}
        <img
          ref={imgRef}
          src={imageSrc}
          srcSet={imageSrcSet}
          sizes={imageSrcSet ? "(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 320px" : undefined}
          width={800}
          height={1000}
          alt={currentImg.altText || product.name}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          onLoad={() => setImgLoaded(true)}
          onError={() => setImgLoaded(true)}
          className={`w-full h-full object-cover transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.03] ${
            imgLoaded ? "opacity-100" : "opacity-0"
          }`}
        />
        <span className="absolute top-3 left-3 bg-white/90 backdrop-blur-sm px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-[#57534E]">
          {product.category.name}
        </span>
        {hasVideo ? (
          <span className="absolute top-3 right-3 bg-[#2C1810]/85 text-[#FAF8F5] backdrop-blur-sm px-2 py-1 text-[10px] uppercase tracking-[0.14em] inline-flex items-center gap-1">
            <Play className="w-2.5 h-2.5 fill-current" />
            Video
          </span>
        ) : null}

        {gallery.length > 1 ? (
          <>
            <button
              type="button"
              onClick={(e) => stepPhoto(e, -1)}
              aria-label={`Previous photo of ${product.name}`}
              className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/85 hover:bg-white text-[#1C1917] flex items-center justify-center shadow opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-[opacity,transform] duration-150 active:scale-95"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => stepPhoto(e, 1)}
              aria-label={`Next photo of ${product.name}`}
              className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/85 hover:bg-white text-[#1C1917] flex items-center justify-center shadow opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-[opacity,transform] duration-150 active:scale-95"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <div className="absolute bottom-2.5 inset-x-0 flex justify-center gap-1 pointer-events-none">
              {gallery.slice(0, 5).map((_, idx) => (
                <span
                  key={idx}
                  className={`h-1 rounded-full transition-[width,background-color] duration-150 ${
                    imgIdx === idx ? "w-4 bg-white" : "w-1 bg-white/55"
                  }`}
                />
              ))}
            </div>
          </>
        ) : null}
      </Link>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-1.5">
          <Link href={`/products/${product.slug}`}>
            <h3 className="font-editorial text-xl font-medium text-[#1C1917] group-hover:text-[var(--brand-accent)] transition-colors duration-150 leading-snug">
              {product.name}
            </h3>
          </Link>
          <p className="text-xs text-[#78716C] line-clamp-2 leading-relaxed">
            {product.shortDescription}
          </p>
        </div>

        <div className="pt-3 border-t border-[#F3EFE9] flex items-center justify-between gap-3">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-base font-semibold text-[#1C1917]">
                {formatINR(product.basePricePaise)}
              </span>
              {hasValidOriginal ? (
                <span className="text-xs text-[#78716C] line-through">
                  {formatINR(product.originalPricePaise!)}
                </span>
              ) : null}
            </div>
            {product.variants.length > 0 ? (
              <p className="text-[11px] text-[#78716C] mt-0.5">
                {product.variants.length} {product.variants.length === 1 ? "option" : "options"}
              </p>
            ) : null}
          </div>

          <Link
            href={`/products/${product.slug}`}
            className="inline-flex items-center gap-1 text-xs uppercase tracking-[0.12em] font-semibold text-[#2C1810] hover:text-[var(--brand-accent)] transition-colors duration-150 press-feedback"
          >
            View
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
