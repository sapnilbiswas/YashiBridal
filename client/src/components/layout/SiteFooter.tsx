import React from "react";
import Link from "next/link";
import { MessageCircle, Mail, Phone, MapPin, Clock } from "lucide-react";
import { safeCreateWhatsAppLink } from "@repo/utils";

interface SiteFooterProps {
  brandName: string;
  brandTagline: string;
  whatsappNumber: string;
  businessPhone: string;
  businessEmail: string;
  businessAddress: string;
  businessHours: string;
  socialLinks: Record<string, string>;
  categories: Array<{ name: string; slug: string }>;
  collections: Array<{ name: string; slug: string }>;
}

export function SiteFooter({
  brandName,
  brandTagline,
  whatsappNumber,
  businessPhone,
  businessEmail,
  businessAddress,
  businessHours,
  socialLinks,
  categories,
  collections,
}: SiteFooterProps) {
  const waHref = safeCreateWhatsAppLink(
    whatsappNumber,
    `Hello ${brandName}! I have an enquiry from your website.`
  );

  return (
    <footer className="bg-[#1C1917] text-[#E7E1D8] mt-14">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-20 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
        <div className="space-y-4">
          <div>
            <h2 className="font-editorial text-2xl sm:text-3xl text-white tracking-wide">
              {brandName}
            </h2>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#A67C52] font-medium mt-1">
              by New Prem Nagar
            </p>
          </div>
          <p className="text-sm text-[#A8A29E] leading-relaxed">{brandTagline}</p>
          <p className="text-xs text-[#78716C] leading-relaxed">
            This platform showcases curated pieces for direct WhatsApp enquiry. Final
            availability, bespoke customisation, pricing, and delivery are confirmed directly
            with our stylists on WhatsApp.
          </p>
        </div>

        <div>
          <h3 className="text-xs uppercase tracking-[0.18em] text-[#A67C52] font-semibold mb-4">
            Categories
          </h3>
          <ul className="space-y-2.5 text-sm">
            <li>
              <Link href="/products" className="hover:text-white transition-colors">
                All Catalogue Pieces
              </Link>
            </li>
            {categories.map((cat) => (
              <li key={cat.slug}>
                <Link
                  href={`/categories/${cat.slug}`}
                  className="hover:text-white transition-colors"
                >
                  {cat.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="text-xs uppercase tracking-[0.18em] text-[#A67C52] font-semibold mb-4">
            Collections & Studio
          </h3>
          <ul className="space-y-2.5 text-sm">
            {collections.map((col) => (
              <li key={col.slug}>
                <Link
                  href={`/collections/${col.slug}`}
                  className="hover:text-white transition-colors"
                >
                  {col.name}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/about" className="hover:text-white transition-colors">
                About the Atelier
              </Link>
            </li>
            <li>
              <Link href="/contact" className="hover:text-white transition-colors">
                Contact & Appointments
              </Link>
            </li>
            <li>
              <Link href="/privacy" className="hover:text-white transition-colors">
                Privacy & WhatsApp Updates
              </Link>
            </li>
          </ul>
        </div>

        <div className="space-y-3 text-sm">
          <h3 className="text-xs uppercase tracking-[0.18em] text-[#A67C52] font-semibold mb-4">
            Direct Concierge
          </h3>
          {waHref ? (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#A67C52] text-white text-xs uppercase tracking-wider font-medium hover:bg-[#8E6640] transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              Message on WhatsApp
            </a>
          ) : null}
          {businessPhone ? (
            <p className="flex items-center gap-2 text-[#D6D3D1] pt-2">
              <Phone className="w-4 h-4 text-[#A67C52] shrink-0" />
              <span>{businessPhone}</span>
            </p>
          ) : null}
          {businessEmail ? (
            <p className="flex items-center gap-2 text-[#D6D3D1]">
              <Mail className="w-4 h-4 text-[#A67C52] shrink-0" />
              <span className="break-all">{businessEmail}</span>
            </p>
          ) : null}
          {businessAddress ? (
            <p className="flex items-start gap-2 text-[#A8A29E] text-xs leading-relaxed">
              <MapPin className="w-4 h-4 text-[#A67C52] shrink-0 mt-0.5" />
              <span>{businessAddress}</span>
            </p>
          ) : null}
          {businessHours ? (
            <p className="flex items-center gap-2 text-[#A8A29E] text-xs">
              <Clock className="w-4 h-4 text-[#A67C52] shrink-0" />
              <span>{businessHours}</span>
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-[#A8A29E]">
            {socialLinks.instagram ? (
              <a
                href={socialLinks.instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white underline underline-offset-4"
              >
                Instagram
              </a>
            ) : null}
            {socialLinks.pinterest ? (
              <a
                href={socialLinks.pinterest}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white underline underline-offset-4"
              >
                Pinterest
              </a>
            ) : null}
            {socialLinks.facebook ? (
              <a
                href={socialLinks.facebook}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white underline underline-offset-4"
              >
                Facebook
              </a>
            ) : null}
            {socialLinks.youtube ? (
              <a
                href={socialLinks.youtube}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white underline underline-offset-4"
              >
                YouTube
              </a>
            ) : null}
          </div>
        </div>
      </div>
      <div className="border-t border-[#292524] py-6 px-4 text-center text-xs text-[#78716C]">
        © {new Date().getFullYear()} {brandName} by New Prem Nagar. Curated Catalogue &amp; Direct WhatsApp Enquiries.
      </div>
    </footer>
  );
}
