"use client";

import React, { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { ImageFieldInput, type MediaPickerOption } from "./ImageFieldInput";

export interface SectionConfig {
  customOrdered?: boolean;
  eyebrow?: string | null;
  ctaLabel?: string | null;
  ctaHref?: string | null;
  itemLimit?: number | null;
  pinnedProductId?: string | null;
  pinnedCollectionId?: string | null;
  secondaryImageUrl?: string | null;
  storyPillars?: Array<{ title: string; description: string }>;
  showCuratedCarousel?: boolean;
  curatedCarouselEyebrow?: string | null;
  curatedCarouselTitle?: string | null;
  curatedCarouselCtaLabel?: string | null;
  curatedCarouselLimit?: number | null;
}

export interface SectionItem {
  id: string;
  sectionType: string;
  title: string;
  subtitle: string;
  isVisible: boolean;
  displayOrder: number;
  config?: SectionConfig;
}

interface PromotionalBannerState {
  enabled: boolean;
  eyebrow: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  imageUrl: string;
}

interface AppearanceSettings {
  brandName: string;
  brandTagline: string;
  logoUrl: string | null;
  faviconUrl: string | null;
  primaryColor: string;
  accentColor: string;
  announcementBarText: string;
  announcementBarEnabled: boolean;
  heroHeadline: string;
  heroDescription: string;
  heroImageUrl: string | null;
  heroModelUrl: string | null;
  heroCtaLabel: string;
  heroSecondaryCtaLabel: string;
  aboutContent: string;
  promotionalBanner?: Record<string, unknown>;
}

const SECTION_LABELS: Record<string, { label: string; hint: string }> = {
  HERO: { label: "1. Cinematic Hero", hint: "Full-width editorial opening banner & slides" },
  SHOP_BY_CATEGORY: { label: "Explore by Category", hint: "Slow horizontal category carousel" },
  FEATURED_PRODUCTS: { label: "Featured Bridal Pieces", hint: "Static responsive couture grid" },
  PRODUCT_SPOTLIGHT: { label: "Atelier Product Spotlight", hint: "Split-screen editorial showcase" },
  NEW_ARRIVALS: { label: "New Arrivals", hint: "Latest couture pieces grid" },
  FEATURED_COLLECTIONS: { label: "Signature Collections", hint: "Bento / masonry editorial capsules" },
  EDITORIAL_STORY: { label: "Craftsmanship Story", hint: "Brand heritage & artisan pillars" },
  PROMOTIONAL_BANNER: {
    label: "Promotional Banner & Curated Carousel",
    hint: "Optional campaign banner and curated infinite product carousel",
  },
  WHATSAPP_CTA: { label: "WhatsApp Bridal Concierge", hint: "Full-width consultation CTA" },
};

const RECOMMENDED_ORDER = [
  "HERO",
  "SHOP_BY_CATEGORY",
  "FEATURED_PRODUCTS",
  "PRODUCT_SPOTLIGHT",
  "NEW_ARRIVALS",
  "FEATURED_COLLECTIONS",
  "EDITORIAL_STORY",
  "PROMOTIONAL_BANNER",
  "WHATSAPP_CTA",
];

function sortByOrder(list: SectionItem[]): SectionItem[] {
  return [...list].sort((a, b) => a.displayOrder - b.displayOrder);
}

export function AppearanceForm({
  initialSettings,
  initialSections,
  productOptions = [],
  collectionOptions = [],
  mediaOptions = [],
  storefrontUrl,
}: {
  initialSettings: AppearanceSettings;
  initialSections: SectionItem[];
  productOptions?: Array<{ id: string; name: string; slug: string }>;
  collectionOptions?: Array<{ id: string; name: string; slug: string }>;
  mediaOptions?: MediaPickerOption[];
  storefrontUrl: string;
}) {
  const promoRaw = (initialSettings.promotionalBanner ?? {}) as Partial<PromotionalBannerState>;
  const [settings, setSettings] = useState(initialSettings);
  const [promo, setPromo] = useState<PromotionalBannerState>({
    enabled: Boolean(promoRaw.enabled),
    eyebrow: promoRaw.eyebrow ?? "Atelier Edit 2026",
    title: promoRaw.title ?? "Private Bridal Trousseau Appointments",
    subtitle:
      promoRaw.subtitle ??
      "Book a bespoke consultation with our senior stylists on WhatsApp for custom shade & blouse fitting.",
    ctaLabel: promoRaw.ctaLabel ?? "Book on WhatsApp",
    ctaHref: promoRaw.ctaHref ?? "/contact",
    imageUrl: promoRaw.imageUrl ?? "",
  });

  const [sections, setSections] = useState<SectionItem[]>(() => sortByOrder(initialSections));
  const [expandedSectionId, setExpandedSectionId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [purging, setPurging] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const moveSection = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= sections.length) return;
    setSections((prev) => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      if (!moved) return prev;
      next.splice(target, 0, moved);
      return next.map((s, i) => ({
        ...s,
        displayOrder: i + 1,
        config: { ...(s.config ?? {}), customOrdered: true },
      }));
    });
  };

  const resetRecommendedOrder = () => {
    setSections((prev) =>
      [...prev]
        .sort((a, b) => {
          const ia = RECOMMENDED_ORDER.indexOf(a.sectionType);
          const ib = RECOMMENDED_ORDER.indexOf(b.sectionType);
          return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
        })
        .map((s, i) => ({
          ...s,
          displayOrder: i + 1,
          config: { ...(s.config ?? {}), customOrdered: true },
        }))
    );
    setNotice({
      type: "ok",
      text: "Section list arranged to the recommended bridal editorial sequence. Click Publish Appearance to apply live.",
    });
  };

  const updateSectionConfig = (idx: number, patch: Partial<SectionConfig>) => {
    setSections((prev) =>
      prev.map((x, i) =>
        i === idx
          ? {
              ...x,
              config: { ...(x.config ?? {}), ...patch, customOrdered: true },
            }
          : x
      )
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          settings: {
            brandName: settings.brandName,
            brandTagline: settings.brandTagline,
            logoUrl: settings.logoUrl || "",
            faviconUrl: settings.faviconUrl || "",
            primaryColor: settings.primaryColor,
            accentColor: settings.accentColor,
            announcementBarText: settings.announcementBarText,
            announcementBarEnabled: settings.announcementBarEnabled,
            heroHeadline: settings.heroHeadline,
            heroDescription: settings.heroDescription,
            heroImageUrl: settings.heroImageUrl || "",
            heroModelUrl: settings.heroModelUrl || "",
            heroCtaLabel: settings.heroCtaLabel,
            heroSecondaryCtaLabel: settings.heroSecondaryCtaLabel,
            aboutContent: settings.aboutContent,
            promotionalBanner: promo,
          },
          sections: sections.map((s, idx) => ({
            id: s.id,
            isVisible: s.isVisible,
            displayOrder: idx + 1,
            title: s.title,
            subtitle: s.subtitle,
            config: { ...(s.config ?? {}), customOrdered: true },
          })),
        }),
      });
      if (res.ok) {
        setNotice({
          type: "ok",
          text: "Appearance, section order, and storefront cache published.",
        });
      } else {
        const json = (await res.json()) as { error?: { message?: string } };
        setNotice({ type: "err", text: json.error?.message || "Failed to save appearance." });
      }
    } finally {
      setSaving(false);
    }
  };

  const handlePurgeCache = async () => {
    setPurging(true);
    setNotice(null);
    try {
      const res = await fetch("/api/settings/revalidate", { method: "POST" });
      if (res.ok) {
        setNotice({ type: "ok", text: "Storefront cache revalidation triggered." });
      } else {
        setNotice({ type: "err", text: "Failed to trigger cache revalidation." });
      }
    } finally {
      setPurging(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-8 [&_input]:dark:bg-[#0F1218] [&_input]:dark:border-slate-700 [&_input]:dark:text-slate-100 [&_textarea]:dark:bg-[#0F1218] [&_textarea]:dark:border-slate-700 [&_textarea]:dark:text-slate-100 [&_select]:dark:bg-[#0F1218] [&_select]:dark:border-slate-700 [&_select]:dark:text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-slate-900 dark:text-white">
            Storefront Appearance &amp; Section Controls
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Control brand logos, colors, hero media, promotional banners, and reorder or customize
            every homepage section without redeploying.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={storefrontUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#13161D] hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Preview Storefront
          </a>
          <button
            type="button"
            onClick={handlePurgeCache}
            disabled={purging}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#13161D] hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${purging ? "animate-spin" : ""}`} />
            {purging ? "Purging..." : "Purge Cache"}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#2C1810] dark:bg-[#C8A074] text-white dark:text-[#0B0D11] text-sm font-medium disabled:opacity-50"
          >
            <Check className="w-4 h-4" />
            {saving ? "Publishing..." : "Publish Appearance"}
          </button>
        </div>
      </div>

      {notice ? (
        <div
          className={`p-3 border text-xs rounded-lg ${
            notice.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-red-50 border-red-200 text-red-900"
          }`}
        >
          {notice.text}
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 [&>div]:dark:bg-[#13161D] [&>div]:dark:border-[#232936] [&_h2]:dark:text-slate-100">
        {/* Brand, Logos & Palette */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <h2 className="text-sm font-semibold text-slate-900">Brand Identity, Logos &amp; Palette</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Brand Name</label>
              <input
                value={settings.brandName}
                onChange={(e) => setSettings({ ...settings, brandName: e.target.value })}
                className="w-full px-3 py-2 text-sm border rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Brand Tagline</label>
              <input
                value={settings.brandTagline}
                onChange={(e) => setSettings({ ...settings, brandTagline: e.target.value })}
                className="w-full px-3 py-2 text-sm border rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Primary Color (Hex)</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={settings.primaryColor}
                  onChange={(e) => setSettings({ ...settings, primaryColor: e.target.value })}
                  className="h-9 w-12 border rounded"
                />
                <input
                  value={settings.primaryColor}
                  onChange={(e) => setSettings({ ...settings, primaryColor: e.target.value })}
                  className="flex-1 px-3 py-2 text-sm border rounded-lg font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Accent Color (Hex)</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={settings.accentColor}
                  onChange={(e) => setSettings({ ...settings, accentColor: e.target.value })}
                  className="h-9 w-12 border rounded"
                />
                <input
                  value={settings.accentColor}
                  onChange={(e) => setSettings({ ...settings, accentColor: e.target.value })}
                  className="flex-1 px-3 py-2 text-sm border rounded-lg font-mono"
                />
              </div>
            </div>
          </div>

          <ImageFieldInput
            label="Brand Logo (Navbar & Entrance Overlay)"
            value={settings.logoUrl ?? ""}
            onChange={(url) => setSettings({ ...settings, logoUrl: url })}
            folder="yashibridal/branding"
            mediaOptions={mediaOptions}
          />

          <ImageFieldInput
            label="Favicon / Site Icon"
            value={settings.faviconUrl ?? ""}
            onChange={(url) => setSettings({ ...settings, faviconUrl: url })}
            folder="yashibridal/branding"
            mediaOptions={mediaOptions}
          />

          <div className="pt-2 space-y-2 border-t border-slate-100">
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={settings.announcementBarEnabled}
                onChange={(e) =>
                  setSettings({ ...settings, announcementBarEnabled: e.target.checked })
                }
              />
              Show Announcement Bar (Top Ribbon)
            </label>
            <input
              value={settings.announcementBarText}
              onChange={(e) => setSettings({ ...settings, announcementBarText: e.target.value })}
              placeholder="New Bridal Couture 2026 — Direct Atelier Enquiries on WhatsApp"
              className="w-full px-3 py-2 text-sm border rounded-lg"
            />
          </div>
        </div>

        {/* Hero Content & Media */}
        <div className="bg-white dark:bg-[#13161D] border border-slate-200 dark:border-[#232936] rounded-xl p-4 sm:p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">Hero Content, Imagery &amp; 3D</h2>
          <div>
            <label className="block text-xs font-medium mb-1">Hero Headline</label>
            <input
              value={settings.heroHeadline}
              onChange={(e) => setSettings({ ...settings, heroHeadline: e.target.value })}
              className="w-full px-3 py-2 text-sm border rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Hero Description</label>
            <textarea
              rows={3}
              value={settings.heroDescription}
              onChange={(e) => setSettings({ ...settings, heroDescription: e.target.value })}
              className="w-full px-3 py-2 text-sm border rounded-lg"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Primary CTA Label</label>
              <input
                value={settings.heroCtaLabel}
                onChange={(e) => setSettings({ ...settings, heroCtaLabel: e.target.value })}
                className="w-full px-3 py-2 text-sm border rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Secondary CTA Label</label>
              <input
                value={settings.heroSecondaryCtaLabel}
                onChange={(e) =>
                  setSettings({ ...settings, heroSecondaryCtaLabel: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border rounded-lg"
              />
            </div>
          </div>

          <ImageFieldInput
            label="Hero Primary Atelier Image"
            value={settings.heroImageUrl ?? ""}
            onChange={(url) => setSettings({ ...settings, heroImageUrl: url })}
            folder="yashibridal/hero"
            mediaOptions={mediaOptions}
          />

          <div>
            <label className="block text-xs font-medium mb-1">Hero 3D Model (.glb URL/path)</label>
            <input
              value={settings.heroModelUrl ?? ""}
              onChange={(e) => setSettings({ ...settings, heroModelUrl: e.target.value })}
              placeholder="/models/atelier-showcase.glb"
              className="w-full px-3 py-2 text-sm border rounded-lg"
            />
          </div>
        </div>
      </div>

      {/* Promotional Banner & Atelier Heritage Story */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 [&>div]:dark:bg-[#13161D] [&>div]:dark:border-[#232936] [&_h2]:dark:text-slate-100">
        <div className="bg-white dark:bg-[#13161D] border border-slate-200 dark:border-[#232936] rounded-xl p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Promotional Banner Controls</h2>
            <label className="inline-flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={promo.enabled}
                onChange={(e) => setPromo({ ...promo, enabled: e.target.checked })}
              />
              Enable Banner on Homepage
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Eyebrow Label</label>
              <input
                value={promo.eyebrow}
                onChange={(e) => setPromo({ ...promo, eyebrow: e.target.value })}
                className="w-full px-3 py-2 text-sm border rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">CTA Button Label</label>
              <input
                value={promo.ctaLabel}
                onChange={(e) => setPromo({ ...promo, ctaLabel: e.target.value })}
                className="w-full px-3 py-2 text-sm border rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Banner Title</label>
            <input
              value={promo.title}
              onChange={(e) => setPromo({ ...promo, title: e.target.value })}
              className="w-full px-3 py-2 text-sm border rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Banner Subtitle</label>
            <textarea
              rows={2}
              value={promo.subtitle}
              onChange={(e) => setPromo({ ...promo, subtitle: e.target.value })}
              className="w-full px-3 py-2 text-sm border rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">CTA Link Path or URL</label>
            <input
              value={promo.ctaHref}
              onChange={(e) => setPromo({ ...promo, ctaHref: e.target.value })}
              placeholder="/products or /collections/royal-zardozi-2026"
              className="w-full px-3 py-2 text-sm border rounded-lg"
            />
          </div>
          <ImageFieldInput
            label="Banner Background / Side Visual"
            value={promo.imageUrl}
            onChange={(url) => setPromo({ ...promo, imageUrl: url })}
            folder="yashibridal/banners"
            mediaOptions={mediaOptions}
          />
        </div>

        <div className="bg-white dark:bg-[#13161D] border border-slate-200 dark:border-[#232936] rounded-xl p-4 sm:p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">
            About &amp; Craftsmanship Story (/about &amp; Homepage Story)
          </h2>
          <p className="text-xs text-slate-500">
            Displayed on the About the Atelier page and inside the Homepage Craftsmanship Story
            section.
          </p>
          <textarea
            rows={11}
            value={settings.aboutContent}
            onChange={(e) => setSettings({ ...settings, aboutContent: e.target.value })}
            className="w-full px-3 py-2 text-sm border rounded-lg leading-relaxed"
          />
        </div>
      </div>

      {/* Interactive Homepage Section Builder */}
      <div className="bg-white dark:bg-[#13161D] border border-slate-200 dark:border-[#232936] rounded-xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Homepage Sections — Order, Visibility &amp; Content Controls
            </h2>
            <p className="text-xs text-slate-500">
              Use arrows to reorder sections vertically, toggle visibility, and expand Section
              Options for custom eyebrows, item counts, spotlight picks, and CTAs.
            </p>
          </div>
          <button
            type="button"
            onClick={resetRecommendedOrder}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Recommended Bridal Order
          </button>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-[#232936] border border-slate-200 dark:border-[#232936] rounded-xl overflow-hidden">
          {sections.map((sec, idx) => {
            const meta = SECTION_LABELS[sec.sectionType] ?? {
              label: sec.sectionType,
              hint: "",
            };
            const cfg = sec.config ?? {};
            const expanded = expandedSectionId === sec.id;

            return (
              <div
                key={sec.id}
                className={
                  sec.isVisible
                    ? "bg-white dark:bg-[#13161D]"
                    : "bg-slate-50/70 dark:bg-[#0F1218]"
                }
              >
                <div className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
                  {/* Reorder & Visibility */}
                  <div className="lg:col-span-4 flex items-center gap-2.5">
                    <div className="flex flex-col border border-slate-200 rounded overflow-hidden shrink-0">
                      <button
                        type="button"
                        onClick={() => moveSection(idx, -1)}
                        disabled={idx === 0}
                        aria-label={`Move ${meta.label} up`}
                        className="p-1 hover:bg-slate-100 disabled:opacity-30"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSection(idx, 1)}
                        disabled={idx === sections.length - 1}
                        aria-label={`Move ${meta.label} down`}
                        className="p-1 hover:bg-slate-100 border-t border-slate-200 disabled:opacity-30"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setSections((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, isVisible: !x.isVisible } : x
                          )
                        )
                      }
                      aria-label={`Toggle ${meta.label} visibility`}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium shrink-0 ${
                        sec.isVisible
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {sec.isVisible ? (
                        <>
                          <Eye className="w-3 h-3" /> Visible
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3 h-3" /> Hidden
                        </>
                      )}
                    </button>

                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        #{idx + 1} · {meta.label}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {meta.hint}
                      </p>
                    </div>
                  </div>

                  {/* Section Title */}
                  <div className="lg:col-span-3">
                    <input
                      value={sec.title}
                      onChange={(e) =>
                        setSections((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x))
                        )
                      }
                      placeholder="Section Title"
                      aria-label={`${meta.label} title`}
                      className="w-full px-2.5 py-1.5 text-sm border rounded-lg"
                    />
                  </div>

                  {/* Section Subtitle */}
                  <div className="lg:col-span-3">
                    <input
                      value={sec.subtitle}
                      onChange={(e) =>
                        setSections((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, subtitle: e.target.value } : x
                          )
                        )
                      }
                      placeholder="Section Subtitle"
                      aria-label={`${meta.label} subtitle`}
                      className="w-full px-2.5 py-1.5 text-xs border rounded-lg"
                    />
                  </div>

                  {/* Advanced Section Options Toggle */}
                  <div className="lg:col-span-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setExpandedSectionId(expanded ? null : sec.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50"
                    >
                      Options
                      {expanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {expanded ? (
                  <div className="px-4 pb-5 pt-3 bg-slate-50 dark:bg-[#0F1218] border-t border-slate-200 dark:border-[#232936] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Eyebrow / Overline Text
                      </label>
                      <input
                        value={cfg.eyebrow ?? ""}
                        onChange={(e) =>
                          updateSectionConfig(idx, { eyebrow: e.target.value })
                        }
                        placeholder="e.g. Atelier Signatures"
                        className="w-full px-2.5 py-1.5 text-xs border rounded-lg bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Section CTA Label
                      </label>
                      <input
                        value={cfg.ctaLabel ?? ""}
                        onChange={(e) =>
                          updateSectionConfig(idx, { ctaLabel: e.target.value })
                        }
                        placeholder="e.g. View All Pieces"
                        className="w-full px-2.5 py-1.5 text-xs border rounded-lg bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Section CTA Link
                      </label>
                      <input
                        value={cfg.ctaHref ?? ""}
                        onChange={(e) =>
                          updateSectionConfig(idx, { ctaHref: e.target.value })
                        }
                        placeholder="e.g. /products?featured=true"
                        className="w-full px-2.5 py-1.5 text-xs border rounded-lg bg-white"
                      />
                    </div>

                    {["FEATURED_PRODUCTS", "NEW_ARRIVALS", "FEATURED_COLLECTIONS"].includes(
                      sec.sectionType
                    ) ? (
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          Max Pieces / Cards Shown
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={24}
                          value={cfg.itemLimit ?? ""}
                          onChange={(e) =>
                            updateSectionConfig(idx, {
                              itemLimit: e.target.value ? Number(e.target.value) : null,
                            })
                          }
                          placeholder={sec.sectionType === "NEW_ARRIVALS" ? "8" : "4"}
                          className="w-full px-2.5 py-1.5 text-xs border rounded-lg bg-white"
                        />
                      </div>
                    ) : null}

                    {sec.sectionType === "PRODUCT_SPOTLIGHT" ? (
                      <>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Pinned Spotlight Product
                          </label>
                          <select
                            value={cfg.pinnedProductId ?? ""}
                            onChange={(e) =>
                              updateSectionConfig(idx, {
                                pinnedProductId: e.target.value || null,
                              })
                            }
                            className="w-full px-2.5 py-1.5 text-xs border rounded-lg bg-white"
                          >
                            <option value="">Auto (First 3D / Featured Piece)</option>
                            {productOptions.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Linked Collection Edit
                          </label>
                          <select
                            value={cfg.pinnedCollectionId ?? ""}
                            onChange={(e) =>
                              updateSectionConfig(idx, {
                                pinnedCollectionId: e.target.value || null,
                              })
                            }
                            className="w-full px-2.5 py-1.5 text-xs border rounded-lg bg-white"
                          >
                            <option value="">Auto (Primary Collection)</option>
                            {collectionOptions.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </>
                    ) : null}

                    {["PRODUCT_SPOTLIGHT", "EDITORIAL_STORY"].includes(sec.sectionType) ? (
                      <div className="sm:col-span-2">
                        <ImageFieldInput
                          label="Secondary Overlapping Inset Image"
                          value={cfg.secondaryImageUrl ?? ""}
                          onChange={(url) =>
                            updateSectionConfig(idx, { secondaryImageUrl: url || null })
                          }
                          folder="yashibridal/story"
                          mediaOptions={mediaOptions}
                        />
                      </div>
                    ) : null}

                    {sec.sectionType === "PROMOTIONAL_BANNER" ? (
                      <>
                        <div className="sm:col-span-2 flex items-center gap-2 pt-2">
                          <input
                            type="checkbox"
                            checked={cfg.showCuratedCarousel !== false}
                            onChange={(e) =>
                              updateSectionConfig(idx, {
                                showCuratedCarousel: e.target.checked,
                              })
                            }
                          />
                          <span className="text-xs font-medium text-slate-800">
                            Show &ldquo;Curated Bridal Selections&rdquo; Infinite Carousel
                          </span>
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Curated Carousel Eyebrow
                          </label>
                          <input
                            value={cfg.curatedCarouselEyebrow ?? ""}
                            onChange={(e) =>
                              updateSectionConfig(idx, {
                                curatedCarouselEyebrow: e.target.value,
                              })
                            }
                            placeholder="Editorial Selections"
                            className="w-full px-2.5 py-1.5 text-xs border rounded-lg bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Curated Carousel Title
                          </label>
                          <input
                            value={cfg.curatedCarouselTitle ?? ""}
                            onChange={(e) =>
                              updateSectionConfig(idx, {
                                curatedCarouselTitle: e.target.value,
                              })
                            }
                            placeholder="Curated Bridal Selections"
                            className="w-full px-2.5 py-1.5 text-xs border rounded-lg bg-white"
                          />
                        </div>
                      </>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </form>
  );
}
