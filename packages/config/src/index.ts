import type { TemplateCategory } from "@repo/types";

export const DESIGN_SYSTEM = {
  colors: {
    canvas: "#FAF8F5",
    surface: "#FFFFFF",
    surfaceMuted: "#F3EFE9",
    ink: "#1C1917",
    inkMuted: "#57534E",
    inkSubtle: "#78716C",
    primary: "#2C1810",
    accent: "#A67C52",
    accentHover: "#8E6640",
    border: "#E7E1D8",
    success: "#1F6F50",
    warning: "#B45309",
    danger: "#991B1B",
  },
  typography: {
    displayFont: "'Cormorant Garamond', Georgia, serif",
    sansFont: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif",
    scale: {
      hero: "clamp(2.5rem, 5vw, 4.75rem)",
      h1: "clamp(2rem, 3.6vw, 3.25rem)",
      h2: "clamp(1.5rem, 2.5vw, 2.25rem)",
      h3: "1.25rem",
      body: "1rem",
      small: "0.875rem",
      caption: "0.75rem",
    },
  },
  spacing: {
    sectionY: "clamp(4rem, 7vw, 7rem)",
    containerMax: "1360px",
    gridGap: "1.5rem",
  },
  breakpoints: {
    sm: 640,
    md: 768,
    lg: 1024,
    xl: 1280,
    "2xl": 1536,
  },
  radii: {
    none: "0px",
    sm: "2px",
    md: "6px",
    lg: "12px",
    pill: "9999px",
  },
  shadows: {
    subtle: "0 1px 3px rgba(28, 25, 23, 0.06)",
    elevated: "0 12px 32px -8px rgba(28, 25, 23, 0.10)",
    floating: "0 20px 50px -12px rgba(28, 25, 23, 0.16)",
  },
  motion: {
    durationFast: 0.18,
    durationBase: 0.35,
    durationSlow: 0.65,
    easeEditorial: [0.22, 1, 0.36, 1] as const,
    easeStandard: [0.4, 0, 0.2, 1] as const,
  },
} as const;

export const RESPONSIVE_IMAGE_WIDTHS = [400, 800, 1200] as const;

/**
 * Estimated per-delivered-message INR paise rates for Meta WhatsApp Cloud API (India).
 * Always presented as estimates; actual provider billing depends on Meta's live rate card
 * and entry-point windows.
 */
export const INDIA_ESTIMATED_RATES_PAISE: Record<TemplateCategory, number> = {
  MARKETING: 86, // ~₹0.8631
  UTILITY: 12, // ~₹0.1150
  AUTHENTICATION: 12, // ~₹0.1150
};

export const INTERNATIONAL_FALLBACK_RATE_PAISE = 450;

export const DEFAULT_STORE_SETTINGS = {
  brandName: "Yashi Bridal",
  brandTagline: "Handcrafted Bridal Couture & Trousseau Atelier",
  primaryColor: "#2C1810",
  accentColor: "#A67C52",
  announcementBarText:
    "New Bridal Couture 2026 Collection — Direct Atelier Enquiries on WhatsApp",
  announcementBarEnabled: true,
  heroHeadline: "Heirloom Craftsmanship for Modern Celebrations",
  heroDescription:
    "Explore hand-embroidered bridal lehengas, Banarasi silks, and curated trousseau ensembles. Select your preferred piece and connect directly with our stylists on WhatsApp.",
  heroCtaLabel: "Explore Catalogue",
  heroSecondaryCtaLabel: "Enquire on WhatsApp",
  whatsappEnquiryNumber: "+919907004089",
  businessPhone: "+91 99070 04089",
  businessEmail: "atelier@yashibridal.example.com",
  businessAddress:
    "Atelier Address Pending Configuration (Example: Johari Bazaar, Jaipur, Rajasthan 302003)",
  businessHours: "Tue – Sun: 11:00 AM – 8:00 PM IST",
  defaultEnquiryTemplate:
    "Hello! I am interested in ordering this product.",
  campaignTimezone: "Asia/Kolkata",
  campaignConcurrency: 5,
  campaignDailyBudgetPaise: 1500000, // ₹15,000 default safety cap
  campaignMaxBudgetPaise: 1500000,
  campaignMaxRecipients: 25000,
  contactImportMaxRows: 25000,
  analyticsRetentionDays: 180,
  messageRetentionDays: 365,
  subscriptionEnabled: true,
  aboutContent:
    "Yashi Bridal is a boutique Indian couture studio dedicated to handwoven textiles, zardozi artistry, and personalized bridal consultations. Please review and customize this brand story in Admin Appearance & Settings before launch.",
  privacyNoticeContent:
    "This privacy summary is a configurable template requiring business-owner legal review before production launch. We collect strictly minimal browsing event metrics (without storing personal data) and explicit opt-in WhatsApp contact records solely for requested product enquiries and promotional updates you consent to receive. You may reply STOP or UNSUBSCRIBE on WhatsApp at any time.",
} as const;

export const OPT_OUT_KEYWORDS = [
  "STOP",
  "UNSUBSCRIBE",
  "CANCEL PROMOTIONS",
  "OPTOUT",
  "OPT OUT",
  "STOP PROMO",
  "रोकें",
  "बंद करें",
] as const;

export const STOREFRONT_CACHE_TAGS = {
  PRODUCTS: "storefront:products",
  CATEGORIES: "storefront:categories",
  COLLECTIONS: "storefront:collections",
  SETTINGS: "storefront:settings",
  HOMEPAGE: "storefront:homepage",
} as const;

/**
 * Verified Free-Tier Provider Allowances (audited 2025/2026 official documentation).
 * Used strictly for local telemetry budgeting & exhaustion warnings — never claims guaranteed
 * unlimited zero-cost beyond documented ceilings.
 */
export const FREE_TIER_LIMITS = {
  amplifyBasic: {
    planName: "AWS Amplify Basic (Gen 3)",
    monthlyCostUsd: 0,
    computeVcpuHours: 5,
    memoryGbHours: 400,
    dataTransferGb: 100,
    cdnRequests: 1_000_000,
    hasHardStop: true,
    exhaustionBehavior:
      "Hard stop (no overage charges): execution/SSR pauses until next monthly reset.",
  },
  neonFree: {
    planName: "Neon PostgreSQL Free Tier",
    monthlyCostUsd: 0,
    computeCuHours: 100,
    storageGb: 1,
    egressGb: 5,
    scaleToZeroMinutes: 5,
    hasHardStop: true,
    exhaustionBehavior:
      "Hard stop: compute suspends on CU-hour or egress exhaustion; writes block above 1 GB storage (pg_dump & reads still work).",
  },
  cloudinaryFree: {
    planName: "Cloudinary Free Plan",
    monthlyCostUsd: 0,
    creditsPerRolling30d: 25,
    // 1 credit = 1 GB storage OR 1 GB bandwidth OR 1,000 transformations
    hasHardStop: true,
    exhaustionBehavior:
      "Hard stop (no automatic billing): uploads/transformations/delivery blocked until rolling 30-day credits drop below 25.",
  },
  awsLambdaAlwaysFree: {
    planName: "AWS Lambda (Always Free)",
    monthlyCostUsd: 0,
    requestsPerMonth: 1_000_000,
    gbSecondsPerMonth: 400_000,
    hasHardStop: false,
    exhaustionBehavior:
      "PAYG overages apply if exceeded ($0.20/1M req, $0.0000166667/GB-sec). Mitigated via ReservedConcurrentExecutions=2.",
  },
  eventBridgeSchedulerAlwaysFree: {
    planName: "Amazon EventBridge Scheduler (Always Free)",
    monthlyCostUsd: 0,
    invocationsPerMonth: 14_000_000,
    hasHardStop: false,
    exhaustionBehavior:
      "PAYG overages ($1.00/1M invocations) if exceeded. Keep schedule DISABLED when zero campaigns are queued.",
  },
  cloudWatchLogsAlwaysFree: {
    planName: "Amazon CloudWatch Logs (Always Free)",
    monthlyCostUsd: 0,
    ingestionGbPerMonth: 5,
    retentionDaysMaxFree: 7,
    hasHardStop: false,
    exhaustionBehavior:
      "Standard ingestion ($0.50/GB) & storage fees apply above 5 GB. Mitigated via 7-day log retention.",
  },
  githubActionsPublic: {
    planName: "GitHub Actions (Public Repo)",
    monthlyCostUsd: 0,
    privateRepoLinuxMinutes: 2_000,
    publicRepoMinutes: Infinity,
    hasHardStop: true,
    exhaustionBehavior:
      "Unlimited free standard runners on public repos; 2,000 min/month ($12 credit) hard block on private GitHub Free repos.",
  },
} as const;

export const DEFAULT_COST_PROTECTION_CONFIG = {
  warningThresholdsPct: [50, 75, 90, 95] as number[],
  degradationMode: "auto" as "auto" | "manual" | "off",
  disableLiveAutocompleteAtPct: 90,
  disableSearchEventLoggingAtPct: 85,
  disable3dAutoplayAtPct: 90,
  customDomainAnnualInr: 999,
  whatsappCampaignMonthlyBudgetInr: 0,
} as const;
