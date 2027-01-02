export type AdminRole =
  | "SUPER_ADMIN"
  | "ADMIN"
  | "CATALOG_MANAGER"
  | "CAMPAIGN_MANAGER"
  | "ANALYST";

export type ConsentStatus = "UNKNOWN" | "OPTED_IN" | "OPTED_OUT";

export type CampaignStatus =
  | "DRAFT"
  | "SCHEDULED"
  | "QUEUED"
  | "RUNNING"
  | "PAUSED"
  | "COMPLETED"
  | "CANCELLED"
  | "FAILED";

export type RecipientStatus =
  | "QUEUED"
  | "PROCESSING"
  | "SUBMITTED"
  | "SENT"
  | "DELIVERED"
  | "READ"
  | "RETRY_SCHEDULED"
  | "FAILED"
  | "SKIPPED"
  | "CANCELLED"
  | "UNKNOWN";

export type TemplateCategory = "MARKETING" | "UTILITY" | "AUTHENTICATION";

export type TemplateApprovalStatus =
  | "APPROVED"
  | "PENDING"
  | "REJECTED"
  | "PAUSED"
  | "DISABLED"
  | "IN_APPEAL";

export type AnalyticsEventType =
  | "PRODUCT_VIEW"
  | "CATEGORY_VIEW"
  | "COLLECTION_VIEW"
  | "SEARCH"
  | "PRODUCT_SHARE"
  | "WHATSAPP_ORDER_CLICK"
  | "WHATSAPP_SUPPORT_CLICK"
  | "CAMPAIGN_REFERRAL";

export type HomepageSectionType =
  | "HERO"
  | "FEATURED_COLLECTIONS"
  | "SHOP_BY_CATEGORY"
  | "FEATURED_PRODUCTS"
  | "NEW_ARRIVALS"
  | "PRODUCT_SPOTLIGHT"
  | "PROMOTIONAL_BANNER"
  | "EDITORIAL_STORY"
  | "WHATSAPP_CTA";

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    requestId?: string;
    details?: unknown;
  };
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface AudienceSelectionConfig {
  mode: "ALL_OPTED_IN" | "TAGS" | "SEGMENTS" | "IMPORTS" | "CONTACTS";
  tagIds?: string[];
  segmentIds?: string[];
  importIds?: string[];
  contactIds?: string[];
}

export interface SegmentFilterRules {
  consentStatuses?: ConsentStatus[];
  tagIds?: string[];
  sources?: string[];
  countries?: string[];
  cities?: string[];
  createdAfter?: string;
  createdBefore?: string;
  subscribedAfter?: string;
  engagedCampaignId?: string;
  excludeSuppressed?: boolean;
}

export interface TemplateVariableMapping {
  variableKey: string; // e.g. "1", "2"
  source:
    | "CONTACT_NAME"
    | "PRODUCT_NAME"
    | "PRODUCT_URL"
    | "COLLECTION_URL"
    | "OFFER_TEXT"
    | "STATIC";
  staticValue?: string;
  fallbackValue?: string;
}

export interface CampaignCostEstimate {
  eligibleCount: number;
  templateCategory: TemplateCategory;
  countryBreakdown: Array<{
    country: string;
    count: number;
    unitCostInrPaise: number;
    subtotalInrPaise: number;
  }>;
  estimatedTotalInrPaise: number;
  estimatedDurationMinutes: number;
  disclaimer: string;
  isEstimate: true;
}

export interface AudienceValidationSummary {
  totalMatched: number;
  eligibleCount: number;
  duplicateExcluded: number;
  invalidPhoneExcluded: number;
  optedOutExcluded: number;
  suppressedExcluded: number;
  missingConsentExcluded: number;
}

export interface SocialLinksConfig {
  instagram?: string;
  facebook?: string;
  pinterest?: string;
  youtube?: string;
}

export interface PromotionalBannerConfig {
  enabled: boolean;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  ctaLabel?: string;
  ctaHref?: string;
  imageUrl?: string;
}

export type UsageMetricSource =
  | "provider_reported"
  | "database_measured"
  | "local_estimate"
  | "unconfigured";

export type UsageAlertSeverity = "ok" | "info_50" | "warn_75" | "high_90" | "critical_95";

export interface CostProtectionConfig {
  warningThresholdsPct: number[];
  degradationMode: "auto" | "manual" | "off";
  disableLiveAutocompleteAtPct: number;
  disableSearchEventLoggingAtPct: number;
  disable3dAutoplayAtPct: number;
  customDomainAnnualInr: number;
  whatsappCampaignMonthlyBudgetInr: number;
}

export interface ServiceUsageMeter {
  key: string;
  label: string;
  used: number;
  limit: number;
  unit: string;
  percentUsed: number;
  source: UsageMetricSource;
  alertLevel: UsageAlertSeverity;
  note?: string;
}

export interface ServiceUsageReport {
  id:
    | "amplify"
    | "neon"
    | "cloudinary"
    | "lambda"
    | "eventbridge"
    | "cloudwatch"
    | "github";
  name: string;
  planName: string;
  sourceSummary: UsageMetricSource;
  hasHardStop: boolean;
  exhaustionBehavior: string;
  estimatedMonthlyCostUsd: number;
  estimatedMonthlyCostInr: number;
  meters: ServiceUsageMeter[];
  configHint?: string;
}

export interface TrafficBenchmarkScenario {
  monthlyVisitors: number;
  catalogProducts: number;
  amplifyVcpuHours: number;
  amplifyBandwidthGb: number;
  amplifyCdnRequests: number;
  neonCuHours: number;
  neonStorageMb: number;
  cloudinaryCredits: number;
  lambdaGbSeconds: number;
  firstBottleneck: string;
  fitsZeroCostFreeTier: boolean;
  estimatedInfraUsd: number;
  externalWhatsAppCampaignInr: number;
  externalDomainAmortizedInr: number;
}

export interface InfrastructureAlertItem {
  id: string;
  serviceId: ServiceUsageReport["id"];
  serviceName: string;
  meterLabel: string;
  thresholdPct: number;
  currentPct: number;
  severity: UsageAlertSeverity;
  source: UsageMetricSource;
  message: string;
}

export interface InfrastructureUsageOverview {
  generatedAt: string;
  currencyNote: string;
  estimatedTotalInfraCostUsd: number;
  estimatedTotalInfraCostInr: number;
  externalCosts: {
    customDomainAnnualInr: number;
    last30dCampaignMetaSpendInr: number;
    whatsappRatePerMarketingMsgInr: number;
    note: string;
  };
  config: CostProtectionConfig;
  activeAlerts: InfrastructureAlertItem[];
  services: ServiceUsageReport[];
  benchmarks: TrafficBenchmarkScenario[];
  databaseBreakdown: {
    totalBytes: number;
    totalMb: number;
    tables: Array<{ tableName: string; totalBytes: number; approxRows: number }>;
  };
}

export * from "./search";
