import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, MessageCircle } from "lucide-react";
import { safeCreateWhatsAppLink } from "@repo/utils";
import { getCachedStoreSettings } from "@/lib/storefront";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "About the Atelier",
  description: "Discover the craftsmanship and story behind our handcrafted bridal couture.",
};

export default async function AboutPage() {
  const settings = await getCachedStoreSettings();
  const waHref = safeCreateWhatsAppLink(
    settings.whatsappEnquiryNumber,
    `Hello ${settings.brandName}! I would love to learn more about your atelier.`
  );

  return (
    <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-20 space-y-12">
      <header className="space-y-4 max-w-2xl">
        <p className="text-xs uppercase tracking-[0.2em] text-[var(--brand-accent)] font-semibold">
          Our Heritage
        </p>
        <h1 className="font-editorial text-4xl sm:text-5xl font-medium text-[#1C1917]">
          About {settings.brandName}
        </h1>
        <p className="text-xs uppercase tracking-[0.2em] text-[var(--brand-accent)] font-medium">
          by New Prem Nagar
        </p>
        <p className="text-base text-[#57534E]">{settings.brandTagline}</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-10 items-start">
        <div className="md:col-span-5 aspect-[4/5] bg-[#2C1810] border border-[#E7E1D8] overflow-hidden">
          <img
            src={settings.heroImageUrl || "/images/hero-bridal-atelier.svg"}
            alt={settings.brandName}
            className="w-full h-full object-cover"
          />
        </div>
        <div className="md:col-span-7 space-y-6 text-base text-[#44403C] leading-relaxed">
          <p className="whitespace-pre-line">{settings.aboutContent}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
            <div className="bg-white border border-[#E7E1D8] p-5 space-y-2">
              <h2 className="font-editorial text-xl text-[#1C1917]">Personal Curation</h2>
              <p className="text-sm text-[#57534E]">
                Every bridal piece is discussed one-on-one over WhatsApp for shade matching,
                embroidery detail, and sizing guidance.
              </p>
            </div>
            <div className="bg-white border border-[#E7E1D8] p-5 space-y-2">
              <h2 className="font-editorial text-xl text-[#1C1917]">Transparent Process</h2>
              <p className="text-sm text-[#57534E]">
                Browse freely without registration. Availability, bespoke adjustments, and
                delivery timelines are confirmed directly by our studio.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-4 pt-4">
            <Link
              href="/products"
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#2C1810] text-white text-sm font-medium"
            >
              Explore Catalogue <ArrowRight className="w-4 h-4" />
            </Link>
            {waHref ? (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-6 py-3 border border-[#2C1810] text-[#2C1810] text-sm font-medium"
              >
                <MessageCircle className="w-4 h-4 text-[var(--brand-accent)]" />
                Message on WhatsApp
              </a>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
