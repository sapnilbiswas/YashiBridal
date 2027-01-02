"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { buildCloudinaryUrl } from "@repo/utils";

export interface LightboxImageItem {
  id: string;
  secureUrl: string;
  altText: string;
}

interface ProductFullscreenLightboxProps {
  images: LightboxImageItem[];
  initialIndex: number;
  productName: string;
  onClose: () => void;
  onSelectIndex?: (index: number) => void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;

export function ProductFullscreenLightbox({
  images,
  initialIndex,
  productName,
  onClose,
  onSelectIndex,
}: ProductFullscreenLightboxProps) {
  const [activeIdx, setActiveIdx] = useState(() =>
    Math.min(Math.max(0, initialIndex), Math.max(0, images.length - 1))
  );
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [mounted, setMounted] = useState(false);

  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const dragOriginRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(
    null
  );
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const tapCandidateRef = useRef<{ x: number; y: number } | null>(null);
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);
  const lastTouchDoubleTapAtRef = useRef<number>(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  const currentImage = images[activeIdx] ?? images[0];

  const clampPan = useCallback((nextX: number, nextY: number, scale: number) => {
    const stage = stageRef.current;
    const img = imgRef.current;
    if (!stage || !img || scale <= 1) return { x: 0, y: 0 };
    const stageRect = stage.getBoundingClientRect();
    const scaledWidth = (img.offsetWidth || stageRect.width) * scale;
    const scaledHeight = (img.offsetHeight || stageRect.height) * scale;
    const maxX = Math.max(0, (scaledWidth - stageRect.width) / 2);
    const maxY = Math.max(0, (scaledHeight - stageRect.height) / 2);
    return {
      x: maxX === 0 ? 0 : Math.min(maxX, Math.max(-maxX, nextX)),
      y: maxY === 0 ? 0 : Math.min(maxY, Math.max(-maxY, nextY)),
    };
  }, []);

  const applyZoom = useCallback(
    (nextZoom: number) => {
      const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(nextZoom.toFixed(2))));
      setZoom(clamped);
      if (clamped <= 1) {
        setPan({ x: 0, y: 0 });
      } else {
        setPan((prev) => clampPan(prev.x, prev.y, clamped));
      }
    },
    [clampPan]
  );

  const goToIndex = useCallback(
    (nextIdx: number) => {
      if (images.length === 0) return;
      const wrapped = (nextIdx + images.length) % images.length;
      setActiveIdx(wrapped);
      setZoom(1);
      setPan({ x: 0, y: 0 });
      onSelectIndex?.(wrapped);
    },
    [images.length, onSelectIndex]
  );

  // Separate focus lifecycle from keyboard updates so zooming/navigating never steals focus
  useEffect(() => {
    if (!mounted) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeBtnRef.current?.focus();

    return () => {
      document.body.style.overflow = prevOverflow;
      previousFocusRef.current?.focus?.();
    };
  }, [mounted]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goToIndex(activeIdx - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goToIndex(activeIdx + 1);
      } else if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        applyZoom(zoom + 0.5);
      } else if (e.key === "-" || e.key === "_") {
        e.preventDefault();
        applyZoom(zoom - 0.5);
      } else if (e.key === "0") {
        e.preventDefault();
        applyZoom(1);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeIdx, applyZoom, goToIndex, onClose, zoom]);

  const handleDoubleTapOrClick = (clientX: number, clientY: number) => {
    if (zoom > 1.05) {
      applyZoom(1);
      return;
    }
    const stage = stageRef.current;
    const targetZoom = 2.5;
    if (!stage) {
      applyZoom(targetZoom);
      return;
    }
    const rect = stage.getBoundingClientRect();
    const offsetX = rect.left + rect.width / 2 - clientX;
    const offsetY = rect.top + rect.height / 2 - clientY;
    setZoom(targetZoom);
    setPan(clampPan(offsetX * 0.9, offsetY * 0.9, targetZoom));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch") return;
    if (zoom <= 1) return;
    if ((e.target as Element).closest("button")) return;
    e.preventDefault();
    setIsDragging(true);
    dragOriginRef.current = {
      x: e.clientX,
      y: e.clientY,
      panX: pan.x,
      panY: pan.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragOriginRef.current) return;
    const dx = e.clientX - dragOriginRef.current.x;
    const dy = e.clientY - dragOriginRef.current.y;
    setPan(clampPan(dragOriginRef.current.panX + dx, dragOriginRef.current.panY + dy, zoom));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    setIsDragging(false);
    dragOriginRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest("button")) return;

    if (e.touches.length === 2) {
      const [t1, t2] = [e.touches[0]!, e.touches[1]!];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      pinchStartRef.current = { dist, zoom };
      dragOriginRef.current = null;
      swipeStartRef.current = null;
      tapCandidateRef.current = null;
      lastTapRef.current = null;
      return;
    }

    if (e.touches.length === 1) {
      const touch = e.touches[0]!;
      tapCandidateRef.current = { x: touch.clientX, y: touch.clientY };

      if (zoom > 1) {
        dragOriginRef.current = {
          x: touch.clientX,
          y: touch.clientY,
          panX: pan.x,
          panY: pan.y,
        };
        swipeStartRef.current = null;
      } else {
        swipeStartRef.current = { x: touch.clientX, y: touch.clientY };
        dragOriginRef.current = null;
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStartRef.current) {
      const [t1, t2] = [e.touches[0]!, e.touches[1]!];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const ratio = dist / Math.max(1, pinchStartRef.current.dist);
      applyZoom(pinchStartRef.current.zoom * ratio);
      tapCandidateRef.current = null;
      return;
    }
    if (e.touches.length === 1) {
      const touch = e.touches[0]!;
      if (tapCandidateRef.current) {
        const moved = Math.hypot(
          touch.clientX - tapCandidateRef.current.x,
          touch.clientY - tapCandidateRef.current.y
        );
        if (moved > 10) {
          tapCandidateRef.current = null;
        }
      }
      if (dragOriginRef.current && zoom > 1) {
        const dx = touch.clientX - dragOriginRef.current.x;
        const dy = touch.clientY - dragOriginRef.current.y;
        setPan(clampPan(dragOriginRef.current.panX + dx, dragOriginRef.current.panY + dy, zoom));
      }
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      pinchStartRef.current = null;
    }
    if (e.touches.length === 0) {
      const endTouch = e.changedTouches[0];
      let swiped = false;

      if (swipeStartRef.current && zoom <= 1 && images.length > 1 && endTouch) {
        const dx = endTouch.clientX - swipeStartRef.current.x;
        const dy = endTouch.clientY - swipeStartRef.current.y;
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          swiped = true;
          lastTapRef.current = null;
          tapCandidateRef.current = null;
          goToIndex(dx < 0 ? activeIdx + 1 : activeIdx - 1);
        }
      }

      if (!swiped && tapCandidateRef.current && endTouch) {
        const moveDist = Math.hypot(
          endTouch.clientX - tapCandidateRef.current.x,
          endTouch.clientY - tapCandidateRef.current.y
        );
        if (moveDist <= 10) {
          const now = Date.now();
          const prevTap = lastTapRef.current;
          if (
            prevTap &&
            now - prevTap.time < 300 &&
            Math.hypot(endTouch.clientX - prevTap.x, endTouch.clientY - prevTap.y) < 36
          ) {
            lastTapRef.current = null;
            lastTouchDoubleTapAtRef.current = now;
            handleDoubleTapOrClick(endTouch.clientX, endTouch.clientY);
          } else {
            lastTapRef.current = { time: now, x: endTouch.clientX, y: endTouch.clientY };
          }
        } else {
          lastTapRef.current = null;
        }
      }

      tapCandidateRef.current = null;
      dragOriginRef.current = null;
      swipeStartRef.current = null;
    }
  };

  if (!currentImage || !mounted) return null;

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${productName} fullscreen gallery viewer`}
      className="fixed inset-0 z-[100] bg-[#120F0D] text-[#FAF8F5] flex flex-col select-none animate-media-reveal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Top Toolbar */}
      <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-white/10">
        <div className="min-w-0">
          <p className="text-xs uppercase tracking-[0.16em] text-[#C8A074] font-medium truncate">
            {productName}
          </p>
          <p className="text-[11px] text-white/65">
            {images.length > 1 ? `Image ${activeIdx + 1} of ${images.length} · ` : ""}
            {zoom > 1 ? "Drag to pan · Double-click to reset" : "Double-click or pinch to inspect embroidery"}
          </p>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => applyZoom(zoom - 0.5)}
            disabled={zoom <= MIN_ZOOM}
            aria-label="Zoom out"
            className="h-9 w-9 inline-flex items-center justify-center rounded-sm border border-white/15 bg-white/5 hover:bg-white/15 disabled:opacity-35 transition-colors"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span
            aria-live="polite"
            className="min-w-[3.25rem] text-center text-xs font-medium tabular-nums text-white/85"
          >
            {zoom.toFixed(1)}x
          </span>
          <button
            type="button"
            onClick={() => applyZoom(zoom + 0.5)}
            disabled={zoom >= MAX_ZOOM}
            aria-label="Zoom in"
            className="h-9 w-9 inline-flex items-center justify-center rounded-sm border border-white/15 bg-white/5 hover:bg-white/15 disabled:opacity-35 transition-colors"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          {zoom > 1 ? (
            <button
              type="button"
              onClick={() => applyZoom(1)}
              aria-label="Reset zoom"
              className="hidden sm:inline-flex items-center gap-1 h-9 px-2.5 rounded-sm border border-white/15 bg-white/5 hover:bg-white/15 text-xs transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          ) : (
            <button
              type="button"
              onClick={() => applyZoom(2.5)}
              aria-label="Magnify 2.5x"
              className="hidden sm:inline-flex items-center gap-1 h-9 px-2.5 rounded-sm border border-white/15 bg-white/5 hover:bg-white/15 text-xs transition-colors"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              2.5x
            </button>
          )}
          {zoom > 1 ? (
            <button
              type="button"
              onClick={() => applyZoom(1)}
              aria-label="Fit image to screen"
              className="sm:hidden h-9 w-9 inline-flex items-center justify-center rounded-sm border border-white/15 bg-white/5 hover:bg-white/15 transition-colors"
            >
              <Minimize2 className="w-4 h-4" />
            </button>
          ) : null}
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close fullscreen viewer"
            className="ml-1 h-9 w-9 inline-flex items-center justify-center rounded-sm bg-white/15 hover:bg-white/25 text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main High-Resolution Stage + Sibling Nav Controls */}
      <div className="relative flex-1 min-h-0">
        <div
          ref={stageRef}
          onDoubleClick={(e) => {
            if ((e.target as Element).closest("button")) return;
            if (Date.now() - lastTouchDoubleTapAtRef.current < 450) return;
            handleDoubleTapOrClick(e.clientX, e.clientY);
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className={`w-full h-full flex items-center justify-center overflow-hidden p-3 sm:p-6 touch-none ${
            zoom > 1
              ? isDragging
                ? "cursor-grabbing"
                : "cursor-grab"
              : "cursor-zoom-in"
          }`}
        >
          <img
            ref={imgRef}
            src={buildCloudinaryUrl(currentImage.secureUrl, 1200)}
            alt={currentImage.altText || productName}
            draggable={false}
            style={{
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
            }}
            className={`max-h-full max-w-full w-auto h-auto object-contain will-change-transform ${
              isDragging ? "transition-none" : "transition-transform duration-150 ease-out"
            }`}
          />
        </div>

        {images.length > 1 ? (
          <>
            <button
              type="button"
              onClick={() => goToIndex(activeIdx - 1)}
              aria-label="Previous fullscreen image"
              className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-black/55 hover:bg-black/80 border border-white/20 text-white flex items-center justify-center transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => goToIndex(activeIdx + 1)}
              aria-label="Next fullscreen image"
              className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-black/55 hover:bg-black/80 border border-white/20 text-white flex items-center justify-center transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        ) : null}
      </div>

      {/* Bottom Thumbnail Strip — starts flush when overflowing, centered when fitting */}
      {images.length > 1 ? (
        <div className="px-4 py-3 border-t border-white/10 overflow-x-auto no-scrollbar pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-2 w-max mx-auto">
            {images.map((img, idx) => (
              <button
                key={img.id}
                type="button"
                onClick={() => goToIndex(idx)}
                aria-label={`View fullscreen image ${idx + 1}`}
                aria-current={idx === activeIdx ? "true" : undefined}
                className={`w-12 h-14 shrink-0 overflow-hidden border transition-all duration-150 ${
                  idx === activeIdx
                    ? "border-[#C8A074] ring-1 ring-[#C8A074] opacity-100 scale-105"
                    : "border-white/20 opacity-55 hover:opacity-90"
                }`}
              >
                <img
                  src={buildCloudinaryUrl(img.secureUrl, 400, "4:5")}
                  alt=""
                  aria-hidden="true"
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>,
    document.body
  );
}
