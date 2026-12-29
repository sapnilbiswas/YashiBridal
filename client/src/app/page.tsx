import React from "react";
import Link from "next/link";
import { ArrowRight, MessageCircle } from "lucide-react";
import {
  buildCloudinaryUrl,
  formatINR,
  isVideoMedia,
  safeCreateWhatsAppLink,
} from "@repo/utils";
import {
  getCachedCategories,
  getCachedCollections,
  getCachedFeaturedProducts,
  getCachedHomepageSections,
  getCachedNewestProducts,
  getCachedStoreSettings,
} from "@/lib/storefront";
import { HeroSection, type HeroSlide } from "@/components/home/HeroSection";
import { InfiniteCarousel } from "@/components/ui/InfiniteCarousel";
import { ProductCard } from "@/components/products/ProductCard";
import { Product3DShowcase } from "@/components/three/Product3DShowcase";
import { RevealSection } from "@/components/animations/RevealSection";

export const revalidate = 300;

export default async function HomePage() {
  const [
    settings,
    sections,
    categories,
    collections,
    featuredResult,
    newestResult,
  ] = await Promise.all([
    getCachedStoreSettings(),
    getCachedHomepageSections(),
    getCachedCategories(),
    getCachedCollections(true),
    getCachedFeaturedProducts(),
    getCachedNewestProducts(),
  ]);

  const sectionMap = new Map(sections.map((s) => [s.sectionType, s]));
  const isSectionVisible = (type: (typeof sections)[number]["sectionType"]) =>
    sectionMap.get(type)?.isVisible !== false;

  const featuredProducts = featuredResult.items;
  const newestProducts = newestResult.items;

  // Non-overlapping editorial splits across Section 3 (Static Grid), Section 4 (Editorial Split),
  // Section 5 (New Arrivals Static Grid), and Section 8 (Curated Carousel)
  const featuredGridItems = featuredProducts.slice(0, 4);
  const featuredGridIds = new Set(featuredGridItems.map((p) => p.id));

  const newArrivalsGridItems = newestProducts
    .filter((p) => !featuredGridIds.has(p.id))
    .slice(0, 8);
  const newArrivalIds = new Set(newArrivalsGridItems.map((p) => p.id));

  const curatedCarouselPool = featuredProducts
    .filter((p) => !featuredGridIds.has(p.id))
    .concat(newestProducts.filter((p) => !featuredGridIds.has(p.id) && !newArrivalIds.has(p.id)))
    .slice(0, 10);

  const spotlightProduct =
    featuredProducts.find((p) => p.model3d) ?? featuredProducts[0] ?? newestProducts[0];
  const primaryCollection = collections[0];
  const primarySpotlightUrl =
    spotlightProduct?.images.find((img) => !isVideoMedia(img.secureUrl, img.format))
      ?.secureUrl ??
    spotlightProduct?.images[0]?.secureUrl ??
    "/images/hero-bridal-atelier.svg";
  const secondarySpotlightInsetUrl =
    spotlightProduct?.images.find(
      (img) =>
        !isVideoMedia(img.secureUrl, img.format) && img.secureUrl !== primarySpotlightUrl
    )?.secureUrl ??
    collections[1]?.imageUrl ??
    categories[2]?.imageUrl;
  const secondaryShowcasePhoto =
    categories[1]?.imageUrl ?? collections[1]?.imageUrl ?? settings.heroImageUrl;

  const promo = (settings.promotionalBanner ?? {}) as {
    enabled?: boolean;
    eyebrow?: string;
    title?: string;
    subtitle?: string;
    ctaLabel?: string;
    ctaHref?: string;
  };

  const whatsappHref = safeCreateWhatsAppLink(
    settings.whatsappEnquiryNumber,
    `Hello ${settings.brandName}! I would like assistance choosing an outfit.`
  );

  const heroSlides: HeroSlide[] = [
    ...(settings.heroImageUrl
      ? [
          {
            imageUrl: settings.heroImageUrl,
            eyebrow: settings.brandName,
            title: "Bridal Couture Atelier",
            href: "/products",
          },
        ]
      : []),
    ...collections.slice(0, 4).map((c) => ({
      imageUrl: c.imageUrl || "/images/hero-bridal-atelier.svg",
      eyebrow: "Featured Collection",
      title: c.name,
      href: `/collections/${c.slug}`,
    })),
  ];

  // Bento spans for up to 6 signature collections — fixed balanced heights keep top/bottom edges flush
  const getBentoClass = (idx: number, total: number): string => {
    if (idx === 0) return "md:col-span-6 md:row-span-2 h-[320px] md:h-[540px]";
    if (total === 5 && idx >= 3) return "md:col-span-3 md:row-span-1 h-[240px] md:h-[260px]";
    if (idx === 1 || idx === 2) return "md:col-span-3 md:row-span-1 h-[240px] md:h-[260px]";
    return "md:col-span-6 md:row-span-1 h-[240px] md:h-[260px]";
  };

  return (
    <div>
      {/* SECTION 1 — Cinematic Editorial Hero */}
      {isSectionVisible("HERO") ? (
        <HeroSection
          brandName={settings.brandName}
          headline={settings.heroHeadline}
          description={settings.heroDescription}
          ctaLabel={settings.heroCtaLabel}
          secondaryCtaLabel={settings.heroSecondaryCtaLabel}
          heroImageUrl={settings.heroImageUrl}
          heroModelUrl={settings.heroModelUrl}
          whatsappNumber={settings.whatsappEnquiryNumber}
          slides={heroSlides}
        />
      ) : null}

      {/* SECTION 2 — Explore by Category (Carousel #1 of 2: Compact Slow Category Strip) */}
      {isSectionVisible("SHOP_BY_CATEGORY") && categories.length > 0 ? (
        <section className="bg-[#F3EFE9] border-y border-[#E7E1D8] py-10 sm:py-14">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10">
            <RevealSection>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-[var(--brand-accent)] font-semibold mb-1.5">
                    Silhouettes &amp; Weaves
                  </p>
                  <h2 className="font-editorial text-3xl sm:text-4xl font-medium text-[#1C1917]">
                    {sectionMap.get("SHOP_BY_CATEGORY")?.title ?? "Explore by Category"}
                  </h2>
                </div>
                <Link
                  href="/categories"
                  className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] font-semibold text-[#2C1810] hover:text-[var(--brand-accent)]"
                >
                  All Silhouettes <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <InfiniteCarousel
                label="Explore by Category"
                mode="marquee"
                direction="left"
                speedPxPerSec={24}
                gapClassName="gap-4 sm:gap-5 pr-4 sm:pr-5"
                itemClassName="w-[46cqw] sm:w-[29cqw] md:w-[21.5cqw] lg:w-[16.8cqw] shrink-0"
              >
                {categories.map((cat) => (
                  <Link
                    key={cat.id}
                    href={`/categories/${cat.slug}`}
                    className="group bg-white border border-[#E7E1D8] p-3 flex flex-col gap-3 hover:border-[var(--brand-accent)] transition-colors h-full"
                  >
                    <div className="aspect-square rounded-full overflow-hidden bg-[#FAF8F5] mx-auto w-[86%] border border-[#E7E1D8]/80">
                      {cat.imageUrl ? (
                        <img
                          src={buildCloudinaryUrl(cat.imageUrl, 400, "1:1")}
                          alt={cat.name}
                          loading="eager"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : null}
                    </div>
                    <div className="text-center pb-1">
                      <h3 className="font-editorial text-base sm:text-lg font-medium text-[#1C1917] leading-snug">
                        {cat.name}
                      </h3>
                      <p className="text-[11px] uppercase tracking-[0.12em] text-[#78716C] mt-0.5">
                        {cat._count.products} pieces
                      </p>
                    </div>
                  </Link>
                ))}
              </InfiniteCarousel>
            </RevealSection>
          </div>
        </section>
      ) : null}

      {/* SECTION 3 — Featured Bridal Pieces (Static Responsive Couture Grid — No Carousel) */}
      {isSectionVisible("FEATURED_PRODUCTS") && featuredGridItems.length > 0 ? (
        <section className="bg-[#FAF8F5] py-14 sm:py-20 border-b border-[#E7E1D8]">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10">
            <RevealSection>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-[var(--brand-accent)] font-semibold mb-2">
                    Atelier Signatures
                  </p>
                  <h2 className="font-editorial text-3xl sm:text-5xl font-medium text-[#1C1917]">
                    {sectionMap.get("FEATURED_PRODUCTS")?.title ?? "Featured Bridal Pieces"}
                  </h2>
                  {sectionMap.get("FEATURED_PRODUCTS")?.subtitle ? (
                    <p className="text-sm sm:text-base text-[#57534E] mt-2 max-w-2xl">
                      {sectionMap.get("FEATURED_PRODUCTS")!.subtitle}
                    </p>
                  ) : null}
                </div>
                <Link
                  href="/products?featured=true"
                  className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] font-semibold text-[#2C1810] hover:text-[var(--brand-accent)]"
                >
                  View All Featured <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-7">
                {featuredGridItems.map((product, idx) => (
                  <ProductCard key={product.id} product={product} eager staggerIndex={idx} />
                ))}
              </div>
            </RevealSection>
          </div>
        </section>
      ) : null}

      {/* SECTION 4 — Editorial Collection Showcase (Asymmetrical Split-Screen Composition) */}
      {isSectionVisible("PRODUCT_SPOTLIGHT") && spotlightProduct ? (
        <section className="bg-[#2C1810] text-[#FAF8F5] py-16 sm:py-24 overflow-hidden">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-7 relative pr-4 sm:pr-8">
              <div className="w-[88%] sm:w-[82%]">
                <Product3DShowcase
                  modelUrl={null}
                  posterUrl={buildCloudinaryUrl(primarySpotlightUrl, 1200, "4:5")}
                  altText={spotlightProduct.name}
                  className="aspect-[4/5] shadow-2xl"
                />
              </div>
              {secondarySpotlightInsetUrl ? (
                <div className="w-[40%] sm:w-[36%] ml-auto -mt-16 sm:-mt-44 relative z-10 border-4 border-[#2C1810] bg-[#1C1917] shadow-2xl aspect-[4/5] overflow-hidden">
                  <img
                    src={buildCloudinaryUrl(secondarySpotlightInsetUrl, 800, "4:5")}
                    alt={`${spotlightProduct.name} detail`}
                    loading="eager"
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : null}
            </div>

            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-3">
                <p className="text-xs uppercase tracking-[0.24em] text-[#E5C89B] font-semibold">
                  {primaryCollection?.name ?? "In the Atelier Spotlight"}
                </p>
                <h2 className="font-editorial text-3xl sm:text-5xl font-medium leading-[1.08] text-white">
                  {spotlightProduct.name}
                </h2>
              </div>

              <p className="text-sm sm:text-base text-[#D6D3D1] leading-relaxed">
                {spotlightProduct.shortDescription}
              </p>

              <div className="border-y border-white/15 py-4 flex items-center justify-between gap-4">
                <div>
                  <span className="block text-[10px] uppercase tracking-[0.2em] text-[#E5C89B]/80">
                    Couture Investment
                  </span>
                  <span className="font-editorial text-2xl sm:text-3xl text-white">
                    {formatINR(spotlightProduct.basePricePaise)}
                  </span>
                </div>
                <span className="text-xs text-[#D6D3D1] text-right">
                  Custom bespoke sizing<br />via WhatsApp consultation
                </span>
              </div>

              <div className="flex flex-wrap gap-4 pt-1">
                <Link
                  href={`/products/${spotlightProduct.slug}`}
                  className="inline-flex items-center gap-2.5 px-7 py-3.5 bg-[#A67C52] hover:bg-[#8E6640] text-white text-sm font-medium transition-colors"
                >
                  Inspect Ensemble <ArrowRight className="w-4 h-4" />
                </Link>
                {primaryCollection ? (
                  <Link
                    href={`/collections/${primaryCollection.slug}`}
                    className="inline-flex items-center gap-2 px-6 py-3.5 border border-white/30 text-[#FAF8F5] hover:border-[#E5C89B] hover:text-[#E5C89B] text-sm font-medium transition-colors"
                  >
                    Explore Edit
                  </Link>
                ) : null}
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* SECTION 5 — New Arrivals (Curated Static Product Grid with Staggered Reveal) */}
      {isSectionVisible("NEW_ARRIVALS") && newArrivalsGridItems.length > 0 ? (
        <section className="bg-white py-14 sm:py-20 border-b border-[#E7E1D8]">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10">
            <RevealSection>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-[var(--brand-accent)] font-semibold mb-2">
                    Latest From the Loom
                  </p>
                  <h2 className="font-editorial text-3xl sm:text-4xl font-medium text-[#1C1917]">
                    {sectionMap.get("NEW_ARRIVALS")?.title ?? "New Arrivals"}
                  </h2>
                </div>
                <Link
                  href="/products?sort=newest"
                  className="inline-flex items-center gap-2 px-5 py-2.5 border border-[#2C1810] text-xs uppercase tracking-[0.14em] font-semibold text-[#2C1810] hover:bg-[#2C1810] hover:text-white transition-colors"
                >
                  View All New Arrivals <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-7">
                {newArrivalsGridItems.map((product, idx) => (
                  <ProductCard key={product.id} product={product} eager staggerIndex={idx} />
                ))}
              </div>
            </RevealSection>
          </div>
        </section>
      ) : null}

      {/* SECTION 6 — Signature Collections (Bento / Masonry Editorial Grid — No Carousel) */}
      {isSectionVisible("FEATURED_COLLECTIONS") && collections.length > 0 ? (
        <section className="bg-[#FAF8F5] py-14 sm:py-20 border-b border-[#E7E1D8]">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10">
            <RevealSection>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-[var(--brand-accent)] font-semibold mb-2">
                    Signature Collections
                  </p>
                  <h2 className="font-editorial text-3xl sm:text-5xl font-medium text-[#1C1917]">
                    {sectionMap.get("FEATURED_COLLECTIONS")?.title ?? "Curated Bridal Edits"}
                  </h2>
                  {sectionMap.get("FEATURED_COLLECTIONS")?.subtitle ? (
                    <p className="text-sm sm:text-base text-[#57534E] mt-2 max-w-2xl">
                      {sectionMap.get("FEATURED_COLLECTIONS")!.subtitle}
                    </p>
                  ) : null}
                </div>
                <Link
                  href="/collections"
                  className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] font-semibold text-[#2C1810] hover:text-[var(--brand-accent)]"
                >
                  All Collections <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                {collections.slice(0, 6).map((col, idx, list) => (
                  <Link
                    key={col.id}
                    href={`/collections/${col.slug}`}
                    className={`group relative overflow-hidden bg-[#2C1810] border border-[#E7E1D8] ${getBentoClass(
                      idx,
                      list.length
                    )}`}
                  >
                    {col.imageUrl ? (
                      <img
                        src={buildCloudinaryUrl(col.imageUrl, idx === 0 ? 1200 : 800, "4:5")}
                        alt={col.name}
                        loading="eager"
                        className="w-full h-full object-cover opacity-85 transition-transform duration-700 ease-out group-hover:scale-105"
                      />
                    ) : null}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8 text-white space-y-1.5">
                      <span className="text-[10px] uppercase tracking-[0.2em] text-[#E5C89B]">
                        {col._count.products} Pieces
                      </span>
                      <h3
                        className={`font-editorial font-medium leading-tight ${
                          idx === 0 ? "text-3xl sm:text-4xl" : "text-xl sm:text-2xl"
                        }`}
                      >
                        {col.name}
                      </h3>
                      {idx === 0 && col.description ? (
                        <p className="text-xs sm:text-sm text-[#E7E1D8] line-clamp-2 max-w-md pt-1">
                          {col.description}
                        </p>
                      ) : null}
                    </div>
                  </Link>
                ))}
              </div>
            </RevealSection>
          </div>
        </section>
      ) : null}

      {/* SECTION 7 — The Craftsmanship Story (Overlapping Editorial Photography + Factual Brand Heritage) */}
      {isSectionVisible("EDITORIAL_STORY") ? (
        <section className="bg-[#F3EFE9] py-16 sm:py-24 border-b border-[#E7E1D8]">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10">
            <RevealSection className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
              <div className="lg:col-span-6 space-y-6">
                <p className="text-xs uppercase tracking-[0.24em] text-[var(--brand-accent)] font-semibold">
                  Heritage, Embroidery &amp; Weaves
                </p>
                <h2 className="font-editorial text-3xl sm:text-5xl font-medium text-[#1C1917] leading-[1.1]">
                  {sectionMap.get("EDITORIAL_STORY")?.title ?? "The Craftsmanship Story"}
                </h2>
                <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
                  {settings.aboutContent}
                </p>
                <div className="grid grid-cols-2 gap-6 border-t border-[#D6CFC5] pt-6">
                  <div>
                    <h3 className="font-editorial text-lg text-[#1C1917] font-medium">
                      Artisan Embroidery
                    </h3>
                    <p className="text-xs text-[#57534E] mt-1 leading-relaxed">
                      Zardozi, dabka, nakshi, chikankari, and hand-worked gota detailing across natural silks.
                    </p>
                  </div>
                  <div>
                    <h3 className="font-editorial text-lg text-[#1C1917] font-medium">
                      Handloom Textiles
                    </h3>
                    <p className="text-xs text-[#57534E] mt-1 leading-relaxed">
                      Pure Katan Banarasi, Kanjivaram korvai, raw mulberry silk, and gossamer organza.
                    </p>
                  </div>
                </div>
                <Link
                  href="/about"
                  className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.16em] font-semibold text-[#2C1810] hover:text-[var(--brand-accent)] pt-2"
                >
                  Read Our Atelier Story <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="lg:col-span-6 relative pr-4 sm:pr-8">
                <div className="w-[86%] sm:w-[82%] aspect-[4/5] overflow-hidden border border-[#E7E1D8] bg-[#2C1810] shadow-lg">
                  {settings.heroImageUrl ? (
                    <img
                      src={buildCloudinaryUrl(settings.heroImageUrl, 1200, "4:5")}
                      alt={`${settings.brandName} atelier craftsmanship`}
                      loading="eager"
                      className="w-full h-full object-cover"
                    />
                  ) : null}
                </div>
                {secondaryShowcasePhoto ? (
                  <div className="w-[42%] sm:w-[38%] ml-auto -mt-16 sm:-mt-40 relative z-10 aspect-[4/5] overflow-hidden border-4 border-[#F3EFE9] bg-white shadow-xl">
                    <img
                      src={buildCloudinaryUrl(secondaryShowcasePhoto, 800, "4:5")}
                      alt="Handloom silk and embroidery texture"
                      loading="eager"
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : null}
              </div>
            </RevealSection>
          </div>
        </section>
      ) : null}

      {/* SECTION 8 — Curated Bridal Selections (Carousel #2 of 2: Single Infinite Product Showcase) */}
      {curatedCarouselPool.length > 0 ? (
        <section className="bg-white py-14 sm:py-20 border-b border-[#E7E1D8]">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10">
            <RevealSection>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-[var(--brand-accent)] font-semibold mb-2">
                    Editorial Selections
                  </p>
                  <h2 className="font-editorial text-3xl sm:text-4xl font-medium text-[#1C1917]">
                    Curated Bridal Selections
                  </h2>
                </div>
                <Link
                  href="/products"
                  className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] font-semibold text-[#2C1810] hover:text-[var(--brand-accent)]"
                >
                  Explore Full Catalogue <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <InfiniteCarousel
                label="Curated Bridal Selections"
                mode="snap"
                direction="left"
                autoPlayMs={4500}
                itemClassName="w-[78cqw] sm:w-[45cqw] lg:w-[29.5cqw] shrink-0"
              >
                {curatedCarouselPool.map((p) => (
                  <ProductCard key={p.id} product={p} eager />
                ))}
              </InfiniteCarousel>
            </RevealSection>
          </div>
        </section>
      ) : null}

      {/* SECTION 9 — WhatsApp Bridal Concierge (Full-Width Luxury Appointment & Styling CTA) */}
      {isSectionVisible("WHATSAPP_CTA") ? (
        <section className="bg-[#2C1810] text-[#FAF8F5] py-16 sm:py-24">
          <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-10 text-center space-y-6">
            <p className="text-xs uppercase tracking-[0.26em] text-[#E5C89B] font-semibold">
              {promo.eyebrow || "Personal Bridal Concierge"}
            </p>
            <h2 className="font-editorial text-3xl sm:text-5xl font-medium text-white max-w-3xl mx-auto leading-[1.12]">
              {promo.title ||
                sectionMap.get("WHATSAPP_CTA")?.title ||
                "Private Trousseau Consultations on WhatsApp"}
            </h2>
            <p className="text-sm sm:text-base text-[#D6D3D1] max-w-2xl mx-auto leading-relaxed">
              {promo.subtitle ||
                sectionMap.get("WHATSAPP_CTA")?.subtitle ||
                "Speak directly with our stylists regarding custom shades, bridal measurements, veil pairing, and delivery timelines."}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4 pt-3">
              {whatsappHref ? (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 px-8 py-4 bg-[#A67C52] hover:bg-[#8E6640] text-white text-sm font-medium transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  Connect on WhatsApp
                </a>
              ) : null}
              <Link
                href={promo.ctaHref || "/contact"}
                className="inline-flex items-center gap-2 px-7 py-4 border border-white/30 text-white hover:border-[#E5C89B] hover:text-[#E5C89B] text-sm font-medium transition-colors"
              >
                Atelier Details <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
