import type { Metadata } from "next";
import { Cormorant_Garamond, Pinyon_Script, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import {
  getCachedCategories,
  getCachedCollections,
  getCachedStoreSettings,
} from "@/lib/storefront";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { EntranceSessionGuard } from "@/components/home/EntranceSessionGuard";
import { HomepageEntrance } from "@/components/home/HomepageEntrance";
import { ENTRANCE_INLINE_SCRIPT } from "@/lib/entrance-gate";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-cormorant",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

const pinyonScript = Pinyon_Script({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-script",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getCachedStoreSettings().catch(() => null);
  const brandName = settings?.brandName ?? "Yashi Bridal";
  const tagline = settings?.brandTagline ?? "Handcrafted Bridal Couture & Trousseau Atelier";
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  return {
    metadataBase: new URL(appUrl),
    alternates: {
      canonical: "./",
    },
    ...(settings?.faviconUrl ? { icons: { icon: settings.faviconUrl } } : {}),
    title: {
      default: `${brandName} — ${tagline}`,
      template: `%s | ${brandName}`,
    },
    description:
      settings?.heroDescription ??
      "Explore curated bridal couture and order directly via WhatsApp.",
    openGraph: {
      type: "website",
      siteName: brandName,
      title: brandName,
      description: tagline,
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [settings, categories, collections] = await Promise.all([
    getCachedStoreSettings().catch(() => null),
    getCachedCategories().catch(() => []),
    getCachedCollections(false).catch(() => []),
  ]);

  const primaryColor = settings?.primaryColor || "#2C1810";
  const accentColor = settings?.accentColor || "#A67C52";

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${cormorant.variable} ${jakarta.variable} ${pinyonScript.variable}`}
      style={
        {
          "--brand-primary": primaryColor,
          "--brand-accent": accentColor,
        } as React.CSSProperties
      }
    >
      <head>
        <link rel="dns-prefetch" href="https://res.cloudinary.com" />
        <link rel="preconnect" href="https://res.cloudinary.com" crossOrigin="anonymous" />
        <script dangerouslySetInnerHTML={{ __html: ENTRANCE_INLINE_SCRIPT }} />
      </head>
      <body className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#1C1917]">
        <EntranceSessionGuard />
        <HomepageEntrance
          brandName={settings?.brandName ?? "Yashi Bridal"}
          logoUrl={settings?.logoUrl}
        />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:bg-[#2C1810] focus:text-white focus:px-4 focus:py-2 focus:text-sm"
        >
          Skip to main content
        </a>
        <SiteHeader
          brandName={settings?.brandName ?? "Yashi Bridal"}
          logoUrl={settings?.logoUrl}
          announcementEnabled={settings?.announcementBarEnabled ?? true}
          announcementText={
            settings?.announcementBarText ??
            "New Bridal Couture 2026 — Direct Atelier Enquiries on WhatsApp"
          }
          whatsappNumber={settings?.whatsappEnquiryNumber ?? "+919907004089"}
          categories={categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug }))}
          collections={collections.map((c) => ({ id: c.id, name: c.name, slug: c.slug }))}
        />
        <main id="main-content" className="flex-1">
          {children}
        </main>
        <SiteFooter
          brandName={settings?.brandName ?? "Yashi Bridal"}
          brandTagline={
            settings?.brandTagline ?? "Handcrafted Bridal Couture & Trousseau Atelier"
          }
          whatsappNumber={settings?.whatsappEnquiryNumber ?? "+919907004089"}
          businessPhone={settings?.businessPhone ?? "+91 99070 04089"}
          businessEmail={settings?.businessEmail ?? "atelier@yashibridal.example.com"}
          businessAddress={settings?.businessAddress ?? ""}
          businessHours={settings?.businessHours ?? ""}
          socialLinks={(settings?.socialLinks as Record<string, string>) ?? {}}
          categories={categories.slice(0, 5).map((c) => ({ name: c.name, slug: c.slug }))}
          collections={collections.slice(0, 4).map((c) => ({ name: c.name, slug: c.slug }))}
        />
      </body>
    </html>
  );
}
