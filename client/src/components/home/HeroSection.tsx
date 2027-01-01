"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, MessageCircle } from "lucide-react";
import { buildCloudinaryUrl, safeCreateWhatsAppLink } from "@repo/utils";

export interface HeroSlide {
  imageUrl: string;
  eyebrow: string;
  title: string;
  href: string;
}

interface HeroSectionProps {
  brandName: string;
  headline: string;
  description: string;
  ctaLabel: string;
  secondaryCtaLabel: string;
  heroImageUrl?: string | null;
  heroModelUrl?: string | null;
  whatsappNumber: string;
  slides?: HeroSlide[];
}

export function HeroSection({
  brandName,
  headline,
  description,
  ctaLabel,
  secondaryCtaLabel,
  heroImageUrl,
  heroModelUrl: _heroModelUrl,
  whatsappNumber,
  slides,
}: HeroSectionProps) {
  const slideList: HeroSlide[] =
    slides && slides.length > 0
      ? slides
      : [
          {
            imageUrl: heroImageUrl || "/images/hero-bridal-atelier.svg",
            eyebrow: brandName,
            title: "Explore Bridal Couture",
            href: "/products",
          },
        ];

  const [activeSlide, setActiveSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const [shouldReduceMotion, setShouldReduceMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setShouldReduceMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setShouldReduceMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (slideList.length <= 1 || paused || shouldReduceMotion) return;
    const timer = setInterval(() => {
      if (!document.hidden) {
        setActiveSlide((prev) => (prev + 1) % slideList.length);
      }
    }, 4500);
    return () => clearInterval(timer);
  }, [slideList.length, paused, shouldReduceMotion]);

  const current = slideList[activeSlide] ?? slideList[0]!;
  const headlineWords = headline.trim().split(/\s+/);
  const waHref = safeCreateWhatsAppLink(
    whatsappNumber,
    `Hello ${brandName}! I would like to explore your bridal collection.`
  );

  return (
    <section className="relative overflow-hidden border-b border-[#E7E1D8] bg-[#FAF8F5]">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-16 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Immediate SSR hero copy & CTAs — zero blocking preloaders */}
        <div className="lg:col-span-7 space-y-5 sm:space-y-6">
          <p className="text-[11px] sm:text-xs uppercase tracking-[0.2em] sm:tracking-[0.22em] text-[var(--brand-accent)] font-semibold yb-hero-eyebrow">
            {brandName} · by New Prem Nagar
          </p>
          <h1 className="font-editorial text-[2.35rem] sm:text-5xl lg:text-6xl xl:text-[4.25rem] leading-[1.06] font-medium text-[#1C1917] tracking-[-0.015em]">
            {headlineWords.map((word, idx) => (
              <React.Fragment key={`${word}-${idx}`}>
                <span className="inline-block overflow-hidden align-bottom pb-[0.06em] -mb-[0.06em]">
                  <span
                    className="inline-block yb-hero-word"
                    style={
                      {
                        "--yb-word-delay": `${760 + Math.min(idx, 4) * 26}ms`,
                      } as React.CSSProperties
                    }
                  >
                    {word}
                  </span>
                </span>
                {idx < headlineWords.length - 1 ? " " : null}
              </React.Fragment>
            ))}
          </h1>
          <p className="text-[15px] sm:text-lg text-[#57534E] leading-relaxed max-w-xl yb-hero-support">
            {description}
          </p>
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-4 pt-1 sm:pt-2 yb-hero-actions">
            <Link
              href="/products"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3.5 text-sm font-medium text-white transition-[opacity,transform] duration-150 ease-out hover:opacity-95 active:scale-[0.98]"
              style={{ backgroundColor: "var(--brand-primary)" }}
            >
              <span>{ctaLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            {waHref ? (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3.5 text-sm font-medium border border-[#2C1810] text-[#2C1810] hover:bg-[#F3EFE9] transition-[background-color,transform] duration-150 ease-out active:scale-[0.98]"
              >
                <MessageCircle className="w-4 h-4 text-[var(--brand-accent)]" />
                <span>{secondaryCtaLabel}</span>
              </a>
            ) : null}
          </div>
          <p className="text-xs text-[#78716C] pt-1">
            Browse freely without registration · Order directly with our atelier on WhatsApp
          </p>
        </div>

        {/* Interactive Hero Showcase Carousel with Motion Crossfade + Ken Burns Depth */}
        <div
          className="lg:col-span-5 relative"
          role="region"
          aria-roledescription="carousel"
          aria-label="Hero showcase"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <div className="relative aspect-[4/5] w-full max-w-md mx-auto lg:max-w-none overflow-hidden bg-[#2C1810] shadow-2xl border border-[#E7E1D8] group yb-hero-media">
            {slideList.map((slide, idx) => {
              const isCurrent = idx === activeSlide;
              const hero800 = buildCloudinaryUrl(slide.imageUrl, 800, "4:5");
              const hero1200 = buildCloudinaryUrl(slide.imageUrl, 1200, "4:5");
              const heroSrcSet =
                hero800 !== hero1200 ? `${hero800} 800w, ${hero1200} 1200w` : undefined;
              return (
                <img
                  key={`${idx}-${slide.imageUrl}`}
                  src={hero1200}
                  srcSet={heroSrcSet}
                  sizes={heroSrcSet ? "(max-width: 1024px) 92vw, 520px" : undefined}
                  width={800}
                  height={1000}
                  alt={`${brandName} — ${slide.title}`}
                  loading={idx === 0 ? "eager" : "lazy"}
                  decoding="async"
                  fetchPriority={idx === 0 ? "high" : "auto"}
                  aria-hidden={!isCurrent}
                  className={`absolute inset-0 w-full h-full object-cover transition-all duration-700 ease-out ${
                    isCurrent
                      ? `opacity-100 scale-100 z-[0] ${
                          !paused && !shouldReduceMotion ? "animate-ken-burns" : ""
                        }`
                      : "opacity-0 scale-105 pointer-events-none z-0"
                  }`}
                />
              );
            })}

            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black/80 via-black/30 to-transparent z-[1]" />

            {slideList.length > 1 ? (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setActiveSlide((prev) => (prev - 1 + slideList.length) % slideList.length)
                  }
                  aria-label="Previous hero slide"
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#1C1917] flex items-center justify-center shadow-md opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-all"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSlide((prev) => (prev + 1) % slideList.length)}
                  aria-label="Next hero slide"
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/90 hover:bg-white text-[#1C1917] flex items-center justify-center shadow-md opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-all"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            ) : null}

            <div className="absolute inset-x-5 bottom-5 z-10 flex items-end justify-between gap-4 text-white">
              <Link href={current.href} className="min-w-0 hover:underline">
                <p className="text-[10px] uppercase tracking-[0.18em] text-[#E5C89B]">
                  {current.eyebrow}
                </p>
                <p className="font-editorial text-xl sm:text-2xl leading-tight truncate">
                  {current.title}
                </p>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
