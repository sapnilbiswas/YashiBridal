"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Play,
  Sparkles,
  ZoomIn,
} from "lucide-react";
import {
  buildCloudinaryUrl,
  buildCloudinaryVideoPosterUrl,
  buildCloudinaryVideoUrl,
  isVideoMedia,
} from "@repo/utils";
import { Product3DShowcase } from "@/components/three/Product3DShowcase";
import type { LightboxImageItem } from "./ProductFullscreenLightbox";

const ProductFullscreenLightbox = dynamic(
  () =>
    import("./ProductFullscreenLightbox").then(
      (mod) => mod.ProductFullscreenLightbox
    ),
  { ssr: false }
);

export interface GalleryMediaItem {
  id: string;
  secureUrl: string;
  altText: string;
  format?: string;
}

interface ProductGalleryProps {
  productName: string;
  images: GalleryMediaItem[];
  activeImageIdx: number;
  onSelectImageIdx: (idx: number) => void;
  viewMode: "GALLERY" | "3D";
  onChangeViewMode: (mode: "GALLERY" | "3D") => void;
  model3d: {
    modelUrl: string;
    posterImageUrl: string | null;
    altDescription: string;
  } | null;
}

export function ProductGallery({
  productName,
  images,
  activeImageIdx,
  onSelectImageIdx,
  viewMode,
  onChangeViewMode,
  model3d,
}: ProductGalleryProps) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [hoverSupported, setHoverSupported] = useState(false);
  const [isHoverZooming, setIsHoverZooming] = useState(false);
  const [hasRequestedHiResHover, setHasRequestedHiResHover] = useState(false);
  const [hiResLoadedUrl, setHiResLoadedUrl] = useState<string | null>(null);
  const [zoomOrigin, setZoomOrigin] = useState({ x: 50, y: 50 });

  const stageTouchRef = useRef<{ x: number; y: number } | null>(null);
  const desktopRailRef = useRef<HTMLDivElement>(null);
  const mobileStripRef = useRef<HTMLDivElement>(null);
  const thumbRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const mobileThumbRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    setHoverSupported(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setHoverSupported(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  useEffect(() => {
    // Scroll only the thumbnail containers horizontally/vertically without scrolling the window
    const rail = desktopRailRef.current;
    const deskThumb = thumbRefs.current[activeImageIdx];
    if (rail && deskThumb && typeof rail.scrollTo === "function") {
      const top = deskThumb.offsetTop;
      const bottom = top + deskThumb.offsetHeight;
      if (top < rail.scrollTop) {
        rail.scrollTo({ top });
      } else if (bottom > rail.scrollTop + rail.clientHeight) {
        rail.scrollTo({ top: bottom - rail.clientHeight });
      }
    }

    const strip = mobileStripRef.current;
    const mobThumb = mobileThumbRefs.current[activeImageIdx];
    if (strip && mobThumb && typeof strip.scrollTo === "function") {
      const left = mobThumb.offsetLeft;
      const right = left + mobThumb.offsetWidth;
      if (left < strip.scrollLeft) {
        strip.scrollTo({ left });
      } else if (right > strip.scrollLeft + strip.clientWidth) {
        strip.scrollTo({ left: right - strip.clientWidth });
      }
    }
  }, [activeImageIdx]);

  const activeImage = images[activeImageIdx] ?? images[0]!;
  const activeIsVideo = isVideoMedia(activeImage.secureUrl, activeImage.format);
  const hiResHoverUrl = buildCloudinaryUrl(activeImage.secureUrl, 1200);
  const hiResReady = hiResLoadedUrl === hiResHoverUrl;

  const stillImages = useMemo<LightboxImageItem[]>(
    () =>
      images
        .filter((item) => !isVideoMedia(item.secureUrl, item.format))
        .map((item) => ({
          id: item.id,
          secureUrl: item.secureUrl,
          altText: item.altText || productName,
        })),
    [images, productName]
  );

  const firstStillImage = stillImages[0] ?? activeImage;

  const activeStillIndex = Math.max(
    0,
    stillImages.findIndex((item) => item.id === activeImage.id)
  );

  const stepMedia = (delta: number) => {
    if (images.length <= 1) return;
    onChangeViewMode("GALLERY");
    onSelectImageIdx((activeImageIdx + delta + images.length) % images.length);
  };

  const handleMouseEnterStage = () => {
    if (!hoverSupported || activeIsVideo) return;
    setHasRequestedHiResHover(true);
    setIsHoverZooming(true);
  };

  const handleMouseMoveStage = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!hoverSupported || activeIsVideo) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const xPct = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
    setZoomOrigin({ x: xPct, y: yPct });
    if (!isHoverZooming) setIsHoverZooming(true);
  };

  const handleMouseLeaveStage = () => {
    setIsHoverZooming(false);
  };

  const handleTouchStartStage = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    const touch = e.touches[0]!;
    stageTouchRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEndStage = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = stageTouchRef.current;
    stageTouchRef.current = null;
    if (!start || images.length <= 1) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      stepMedia(dx < 0 ? 1 : -1);
    }
  };

  const openLightbox = () => {
    if (activeIsVideo || stillImages.length === 0) return;
    setIsHoverZooming(false);
    setLightboxOpen(true);
  };

  return (
    <div className="space-y-3">
      {model3d ? (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChangeViewMode("GALLERY")}
            className={`px-3.5 py-1.5 text-xs uppercase tracking-wider border transition-colors ${
              viewMode === "GALLERY"
                ? "bg-[#2C1810] text-white border-[#2C1810]"
                : "bg-white text-[#57534E] border-[#E7E1D8] hover:border-[#A67C52]"
            }`}
          >
            Editorial Photos
          </button>
          <button
            type="button"
            onClick={() => onChangeViewMode("3D")}
            className={`px-3.5 py-1.5 text-xs uppercase tracking-wider border inline-flex items-center gap-1.5 transition-colors ${
              viewMode === "3D"
                ? "bg-[#2C1810] text-white border-[#2C1810]"
                : "bg-white text-[#57534E] border-[#E7E1D8] hover:border-[#A67C52]"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-[#A67C52]" />
            Interactive 3D View
          </button>
        </div>
      ) : null}

      <div className="flex flex-col lg:flex-row lg:items-start gap-3">
        {/* Desktop Vertical Thumbnail Rail */}
        {images.length > 1 ? (
          <div
            ref={desktopRailRef}
            aria-label="Product thumbnails"
            className="hidden lg:flex flex-col gap-2 w-[72px] max-h-[clamp(480px,68vh,580px)] overflow-y-auto no-scrollbar shrink-0 py-0.5 relative"
          >
            {images.map((img, idx) => {
              const thumbIsVideo = isVideoMedia(img.secureUrl, img.format);
              const isActive = activeImageIdx === idx && viewMode === "GALLERY";
              return (
                <button
                  key={img.id}
                  ref={(el) => {
                    thumbRefs.current[idx] = el;
                  }}
                  type="button"
                  onClick={() => {
                    onChangeViewMode("GALLERY");
                    onSelectImageIdx(idx);
                  }}
                  aria-label={
                    thumbIsVideo
                      ? `Play ${productName} video ${idx + 1}`
                      : `View ${productName} image ${idx + 1}`
                  }
                  aria-current={isActive ? "true" : undefined}
                  className={`relative w-full aspect-[4/5] shrink-0 overflow-hidden border transition-all duration-150 bg-[#F4EFE7] ${
                    isActive
                      ? "border-[#A67C52] ring-1 ring-[#A67C52] opacity-100"
                      : "border-[#E7E1D8] opacity-70 hover:opacity-100 hover:border-[#C8B9A6]"
                  }`}
                >
                  <img
                    src={buildCloudinaryUrl(img.secureUrl, 400, "4:5")}
                    alt=""
                    aria-hidden="true"
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                  {thumbIsVideo ? (
                    <span className="absolute inset-0 flex items-center justify-center bg-black/25">
                      <span className="w-6 h-6 rounded-full bg-white/90 text-[#2C1810] flex items-center justify-center shadow">
                        <Play className="w-3 h-3 fill-current ml-0.5" />
                      </span>
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Bounded Neutral Gallery Stage */}
        <div className="flex-1 min-w-0">
          {viewMode === "3D" && model3d ? (
            <Product3DShowcase
              modelUrl={model3d.modelUrl}
              posterUrl={
                model3d.posterImageUrl ||
                buildCloudinaryUrl(firstStillImage.secureUrl, 800)
              }
              altText={model3d.altDescription || productName}
              className="h-[min(52vh,380px)] sm:h-[480px] lg:h-[clamp(480px,68vh,580px)] w-full"
            />
          ) : activeIsVideo ? (
            <div
              key={`video-${activeImage.id}`}
              className="relative h-[min(52vh,380px)] sm:h-[480px] lg:h-[clamp(480px,68vh,580px)] w-full bg-[#1C1917] border border-[#E7E1D8] overflow-hidden group animate-media-reveal flex items-center justify-center"
            >
              <video
                key={activeImage.secureUrl}
                src={buildCloudinaryVideoUrl(activeImage.secureUrl)}
                poster={buildCloudinaryVideoPosterUrl(activeImage.secureUrl, 800)}
                controls
                playsInline
                muted
                loop
                autoPlay
                className="w-full h-full object-contain"
              />
              <span className="absolute top-3.5 left-3.5 bg-[#2C1810]/85 text-[#FAF8F5] backdrop-blur-sm px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] inline-flex items-center gap-1.5">
                <Play className="w-3 h-3 fill-current" />
                Showcase Video
              </span>
              {images.length > 1 ? (
                <>
                  <button
                    type="button"
                    onClick={() => stepMedia(-1)}
                    aria-label="Previous gallery media"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#1C1917] flex items-center justify-center shadow"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepMedia(1)}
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
              data-testid="pdp-main-stage"
              onMouseEnter={handleMouseEnterStage}
              onMouseMove={handleMouseMoveStage}
              onMouseLeave={handleMouseLeaveStage}
              onTouchStart={handleTouchStartStage}
              onTouchEnd={handleTouchEndStage}
              className="relative h-[min(52vh,380px)] sm:h-[480px] lg:h-[clamp(480px,68vh,580px)] w-full bg-[#F4EFE7] border border-[#E7E1D8] overflow-hidden group animate-media-reveal flex items-center justify-center touch-pan-y"
            >
              {/* Stage-sized w-full h-full object-contain so cursor coordinates and transformOrigin share exact coordinate space */}
              <img
                src={buildCloudinaryUrl(activeImage.secureUrl, 800)}
                srcSet={
                  buildCloudinaryUrl(activeImage.secureUrl, 400) !==
                  buildCloudinaryUrl(activeImage.secureUrl, 800)
                    ? `${buildCloudinaryUrl(activeImage.secureUrl, 400)} 400w, ${buildCloudinaryUrl(activeImage.secureUrl, 800)} 800w`
                    : undefined
                }
                sizes="(max-width: 1024px) 100vw, 52vw"
                fetchPriority="high"
                decoding="async"
                alt={activeImage.altText || productName}
                onClick={openLightbox}
                style={
                  hoverSupported && isHoverZooming
                    ? {
                        transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                        transform: "scale(2)",
                      }
                    : undefined
                }
                className="w-full h-full object-contain select-none cursor-zoom-in will-change-transform transition-transform duration-100 ease-out"
              />

              {/* Seamless hi-res w_1200 enhancement layer (fades in only once decoded, never hides base image) */}
              {hoverSupported && hasRequestedHiResHover ? (
                <div
                  aria-hidden="true"
                  className={`hidden lg:flex items-center justify-center absolute inset-0 transition-opacity duration-150 ease-out pointer-events-none ${
                    isHoverZooming && hiResReady ? "opacity-100" : "opacity-0"
                  }`}
                >
                  <img
                    src={hiResHoverUrl}
                    alt=""
                    onLoad={() => setHiResLoadedUrl(hiResHoverUrl)}
                    style={{
                      transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                      transform: isHoverZooming ? "scale(2)" : "scale(1)",
                    }}
                    className="w-full h-full object-contain will-change-transform transition-transform duration-100 ease-out"
                  />
                </div>
              ) : null}

              {/* Prev / Next Controls */}
              {images.length > 1 ? (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      stepMedia(-1);
                    }}
                    aria-label="Previous gallery media"
                    className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#1C1917] flex items-center justify-center shadow-sm border border-[#E7E1D8] opacity-90 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      stepMedia(1);
                    }}
                    aria-label="Next gallery media"
                    className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#1C1917] flex items-center justify-center shadow-sm border border-[#E7E1D8] opacity-90 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              ) : null}

              {/* Bottom Controls Overlay */}
              <div className="absolute bottom-3 inset-x-3 z-10 flex items-center justify-between gap-2 pointer-events-none">
                {images.length > 1 ? (
                  <span className="pointer-events-auto bg-white/90 backdrop-blur-sm border border-[#E7E1D8] px-2.5 py-1 text-[11px] font-medium tabular-nums text-[#2C1810]">
                    {activeImageIdx + 1} / {images.length}
                  </span>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2 pointer-events-auto">
                  {hoverSupported ? (
                    <span className="hidden xl:inline-flex items-center gap-1 bg-white/90 backdrop-blur-sm border border-[#E7E1D8] px-2.5 py-1 text-[11px] text-[#57534E] opacity-0 group-hover:opacity-100 transition-opacity">
                      <ZoomIn className="w-3 h-3 text-[#A67C52]" />
                      2x Hover · Click Fullscreen
                    </span>
                  ) : null}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openLightbox();
                    }}
                    aria-label="Open fullscreen image viewer"
                    className="inline-flex items-center gap-1.5 bg-white/95 hover:bg-white backdrop-blur-sm border border-[#E7E1D8] px-3 py-1.5 text-[11px] uppercase tracking-[0.12em] font-medium text-[#1C1917] shadow-sm transition-colors"
                  >
                    <Maximize2 className="w-3.5 h-3.5 text-[#A67C52]" />
                    <span className="hidden sm:inline">Fullscreen</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Mobile & Tablet Horizontal Thumbnails */}
      {images.length > 1 ? (
        <div
          ref={mobileStripRef}
          aria-label="Mobile product thumbnails"
          className="relative flex lg:hidden gap-2 overflow-x-auto no-scrollbar py-0.5"
        >
          {images.map((img, idx) => {
            const thumbIsVideo = isVideoMedia(img.secureUrl, img.format);
            const isActive = activeImageIdx === idx && viewMode === "GALLERY";
            return (
              <button
                key={`mob-${img.id}`}
                ref={(el) => {
                  mobileThumbRefs.current[idx] = el;
                }}
                type="button"
                onClick={() => {
                  onChangeViewMode("GALLERY");
                  onSelectImageIdx(idx);
                }}
                aria-label={
                  thumbIsVideo
                    ? `Play ${productName} video ${idx + 1}`
                    : `View ${productName} thumbnail ${idx + 1}`
                }
                aria-current={isActive ? "true" : undefined}
                className={`relative w-14 h-[70px] shrink-0 overflow-hidden border transition-all duration-150 bg-[#F4EFE7] ${
                  isActive
                    ? "border-[#A67C52] ring-1 ring-[#A67C52] opacity-100"
                    : "border-[#E7E1D8] opacity-75 hover:opacity-100"
                }`}
              >
                <img
                  src={buildCloudinaryUrl(img.secureUrl, 400, "4:5")}
                  alt=""
                  aria-hidden="true"
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
                {thumbIsVideo ? (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/25">
                    <span className="w-5 h-5 rounded-full bg-white/90 text-[#2C1810] flex items-center justify-center shadow">
                      <Play className="w-2.5 h-2.5 fill-current ml-0.5" />
                    </span>
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}

      {/* Fullscreen Interactive Lightbox (loaded on demand) */}
      {lightboxOpen && stillImages.length > 0 ? (
        <ProductFullscreenLightbox
          images={stillImages}
          initialIndex={activeStillIndex}
          productName={productName}
          onClose={() => setLightboxOpen(false)}
          onSelectIndex={(stillIdx) => {
            const targetStill = stillImages[stillIdx];
            if (!targetStill) return;
            const fullIdx = images.findIndex((item) => item.id === targetStill.id);
            if (fullIdx >= 0) {
              onSelectImageIdx(fullIdx);
            }
          }}
        />
      ) : null}
    </div>
  );
}
