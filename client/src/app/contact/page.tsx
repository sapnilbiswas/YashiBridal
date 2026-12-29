import React from "react";
import type { Metadata } from "next";
import { Mail, MapPin, Phone, Clock, MessageCircle } from "lucide-react";
import { safeCreateWhatsAppLink } from "@repo/utils";
import { getCachedStoreSettings } from "@/lib/storefront";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Contact & Studio",
  description: "Connect with our bridal stylists directly on WhatsApp, phone, or email.",
};

export default async function ContactPage() {
  const settings = await getCachedStoreSettings();
  const waHref = safeCreateWhatsAppLink(
    settings.whatsappEnquiryNumber,
    `Hello ${settings.brandName}! I would like to schedule a consultation or ask a question.`
  );
  const socialLinks = (settings.socialLinks ?? {}) as Record<string, string>;

  return (
    <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-20 space-y-12">
      <header className="space-y-3 max-w-2xl">
        <p className="text-xs uppercase tracking-[0.2em] text-[var(--brand-accent)] font-semibold">
          Direct Concierge
        </p>
        <h1 className="font-editorial text-4xl sm:text-5xl font-medium text-[#1C1917]">
          Contact {settings.brandName}
        </h1>
        <p className="text-xs uppercase tracking-[0.2em] text-[var(--brand-accent)] font-medium">
          by New Prem Nagar
        </p>
        <p className="text-base text-[#57534E]">
          All enquiries, measurements, availability checks, and orders are handled personally
          by our team via WhatsApp.
        </p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="bg-white border border-[#E7E1D8] p-8 space-y-6">
          <h2 className="font-editorial text-2xl text-[#1C1917]">Studio Details</h2>

          <div className="space-y-4 text-sm text-[#44403C]">
            {settings.businessPhone ? (
              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 text-[var(--brand-accent)] mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#78716C]">Phone</p>
                  <p className="font-medium">{settings.businessPhone}</p>
                </div>
              </div>
            ) : null}

            {settings.businessEmail ? (
              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 text-[var(--brand-accent)] mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#78716C]">Email</p>
                  <p className="font-medium break-all">{settings.businessEmail}</p>
                </div>
              </div>
            ) : null}

            {settings.businessAddress ? (
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[var(--brand-accent)] mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#78716C]">Address</p>
                  <p>{settings.businessAddress}</p>
                </div>
              </div>
            ) : null}

            {settings.businessHours ? (
              <div className="flex items-start gap-3">
                <Clock className="w-4 h-4 text-[var(--brand-accent)] mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#78716C]">Hours</p>
                  <p>{settings.businessHours}</p>
                </div>
              </div>
            ) : null}
          </div>

          <div className="pt-4 border-t border-[#E7E1D8] flex flex-wrap gap-4 text-xs uppercase tracking-wider">
            {Object.entries(socialLinks).map(([platform, url]) =>
              url ? (
                <a
                  key={platform}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#2C1810] underline underline-offset-4"
                >
                  {platform}
                </a>
              ) : null
            )}
          </div>
        </div>

        <div className="bg-[#2C1810] text-white p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-3">
            <p className="text-xs uppercase tracking-[0.2em] text-[#E5C89B] font-semibold">
              Fastest Response
            </p>
            <h2 className="font-editorial text-3xl">WhatsApp Styling Desk</h2>
            <p className="text-sm text-[#D6D3D1] leading-relaxed">
              Click below to open WhatsApp with our atelier number ({settings.whatsappEnquiryNumber}).
              You can share product links, request fabric close-ups, or ask about customisation.
            </p>
          </div>
          {waHref ? (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2.5 px-6 py-4 bg-[#A67C52] hover:bg-[#8E6640] text-white text-sm font-medium transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              Start WhatsApp Conversation
            </a>
          ) : null}
        </div>
      </div>
    </div>
  );
}
