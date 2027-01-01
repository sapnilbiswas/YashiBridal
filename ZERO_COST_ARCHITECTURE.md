# Yashi Bridal — Zero-Cost High-Performance Architecture & Benchmarks

> **Objective:** Sustain **₹0/month recurring cloud infrastructure cost** (excluding external Meta WhatsApp template fees and domain registration) while preserving sub-200ms cached response times, 95–100 Lighthouse performance targets, and 12,000-recipient bulk WhatsApp campaigns.
>
> **Important Billing Reality Statement:** Zero-cost operation is **not guaranteed indefinitely beyond provider quotas**; it holds strictly while measured usage stays inside each provider's verified free allowance and hard-stop limits documented below.

---

## 1. Verified Free-Tier Provider Limits, Commercial Eligibility & Expiration

| Service | Plan Tier | Monthly Cost | Verified Free Allowances (2025/2026) | Commercial Use | Expiration |
|---|---|---|---|---|---|
| **AWS Amplify Hosting (Gen 3 Unified)** | Basic | $0 | **5 vCPU-hrs** compute, **400 GB-hrs** memory (shared across builds + SSR + middleware), **100 GB** data transfer, **1M** CDN requests/mo | Permitted | Permanent ($0 Basic tier; traditional Amplify 12-mo free tier expires after 12 months) |
| **Neon PostgreSQL** | Free Tier | $0 | **100 CU-hrs/mo** compute (autoscaling up to 2 CU / ~8 GB RAM), **1 GB** storage/project, **5 GB** egress/mo, 10 branches, **5-min scale-to-zero** | Permitted | Permanent (no credit card required) |
| **Cloudinary** | Free Plan | $0 | **25 credits / rolling 30-day window** (`1 credit` = 1 GB storage OR 1 GB image/video bandwidth OR 1,000 transformations) | Permitted | Permanent (no time limit) |
| **AWS Lambda** | Always Free | $0 | **1,000,000** requests/mo + **400,000 GB-seconds/mo** (~1,600,000s/mo at 256 MB RAM) | Permitted | Always Free (does not expire after 12 months) |
| **Amazon EventBridge Scheduler** | Always Free | $0 | **14,000,000** scheduled invocations/mo | Permitted | Always Free |
| **Amazon CloudWatch Logs** | Always Free | $0 | **5 GB** combined log ingestion/archive/scan/mo + **1,800 min** Live Tail | Permitted | Always Free (keep 7-day retention) |
| **GitHub Actions** | GitHub Free | $0 | **Unlimited** standard Linux minutes (public repo); **2,000 min/mo** ($12 credit equivalent) on private repos | Permitted | Monthly reset |
| **Elastic Cloud (Elasticsearch)** | Trial Only | $0 (14d) → ~$99+/mo | **No permanent free tier exists** (14-day trial only) | N/A | Expires in 14 days — **Excluded** |

---

## 2. Zero-Cost Search Strategy (Neon PostgreSQL FTS + `pg_trgm`)

Because Elastic Cloud has **no permanent free tier**, paid Elasticsearch/OpenSearch/Algolia/Redis hosting is strictly excluded. Instead, `packages/services/src/search.service.ts` implements intelligent bridal discovery natively on Neon PostgreSQL while preserving the `@repo/integrations/elasticsearch` adapter boundary behind `isElasticsearchConfigured()`:

- **Extensions & GIN Indexes (`packages/database/prisma/migrations/20270101000000_zero_cost_fts_cost_protection/migration.sql`):**
  - `pg_trgm` trigram extension + `Product_name_trgm_idx`, `Product_shortDescription_trgm_idx`, `Product_primaryShade_trgm_idx`, `Variant_sku_trgm_idx` (`gin_trgm_ops`).
  - Array GIN indexes on `fabrics`, `embroideryTechniques`, `occasions`, `styles`, and `motifs`.
  - Weighted immutable `tsvector` builder `yashi_product_fts_doc(...)` (`A`: name/slug, `B`: shade/color family/silhouette/fabrics/embroidery/occasions/styles/motifs, `C`: descriptions) indexed via `Product_search_fts_gin_idx`.
- **Natural-Language Discovery & Ranking:**
  - Deterministic parser (`parseBridalSearchQuery`) extracts colours, exotic shades, fabrics, craftsmanship, occasions, styles, and INR price caps (`"under 50000"`).
  - Weighted related shade clusters (e.g. `crimson` -> `maroon/burgundy`, `ivory` -> `champagne/cream`) without collapsing shades together.
  - Damerau-Levenshtein `"Did you mean?"` typo suggestions & synonym dictionaries (`lehnga`/`lehanga`/`lehenga`, `dupatta`/`odhni`/`chunni`, `zari`/`jari`).
  - Dynamic faceted filtering across all taxonomy groups with live counts.

---

## 3. Caching, Static Generation & Neon Scale-to-Zero Design

| Route / Endpoint | Caching Strategy | Revalidation Trigger | Neon Impact |
|---|---|---|---|
| `/` (Homepage) | ISR (`revalidate = 300`) + `unstable_cache` | `POST /api/revalidate` (`storefront:homepage`, `products`, `settings`) | **0 queries** on cached traffic |
| `/products/[slug]` | ISR (`revalidate = 300`) + `unstable_cache` | `POST /api/revalidate` (`storefront:products`) | **0 queries** on cached views |
| `/products`, `/categories/[slug]`, `/collections/[slug]` | `discoverProducts` + categories/collections/facets wrapped in `unstable_cache` (`revalidate = 300`) | Admin mutations call `triggerStorefrontRevalidation` | **0 queries** when warm |
| `/api/products`, `/api/categories`, `/api/collections`, `/api/search` | `unstable_cache` + HTTP `Cache-Control: public, s-maxage=120..300, stale-while-revalidate=300..600` | On-demand cache tag purge | Served by Amplify CDN |
| `/api/health` (Client & Admin) | Shallow JSON response by default (`database: "skipped_for_scale_to_zero"`); DB `SELECT 1` only with `?db=1` | N/A | **Allows Neon 5-min scale-to-zero** |
| Database Pool (`packages/database/src/client.ts`) | `DB_POOL_MAX=3` in production, `idleTimeoutMillis=15000`, `allowExitOnIdle=true` | Idle close | Prevents Neon wakeup & connection exhaustion |

---

## 4. Workload Assumptions & Traffic Benchmarks

Every figure below is computed deterministically via `computeTrafficBenchmark()` in `packages/services/src/infrastructure.service.ts`:

- **Assumptions per visitor session:** `3.5` storefront page views, `~4` image cards per view (`~0.62 MB` Cloudinary `f_auto,q_auto` AVIF/WebP delivery across discrete `400w`/`800w` sizes), `92%` Amplify CDN / Next.js cache hit ratio (`8%` origin SSR/dynamic filter hits), `~4` monthly git deployments across `client` and `admin`.
- **Assumptions for WhatsApp Marketing:** `1` monthly campaign targeting `12,000` opted-in Indian contacts via Node.js 22 ARM64 ZIP Lambda (`256 MB` RAM, batch `100`, concurrency `5`, `maxBatchesPerInvocation=15`), `EventBridge Scheduler` set `DISABLED` when idle.

### Monthly Benchmark Matrix (1,000 to 100,000 Visitors + 12,000-Contact Campaign)

| Monthly Visitors | Catalog Size | Amplify CPU (`5h` cap) | Amplify Transfer (`100 GB` cap) | Amplify CDN Req (`1M` cap) | Neon Compute (`100 CU-h` cap) | Neon Storage (`1,024 MB` cap) | Cloudinary Credits (`25` cap) | Lambda Compute (`400k GB-s` cap) | First Bottleneck | Infra Cost | External Meta WA (12k msgs) | Domain Amortized |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **1,000** | 100 | 0.10 vCPU-h | 0.38 GB | 11,200 | 0.80 CU-h | 32.9 MB | **1.99 cr** | 48 GB-s | Cloudinary (~8%) | **₹0** | ₹10,320 est. | ₹83/mo |
| **5,000** | 100 | 0.11 vCPU-h | 1.92 GB | 56,000 | 0.91 CU-h | 32.9 MB | **4.41 cr** | 48 GB-s | Cloudinary (~18%) | **₹0** | ₹10,320 est. | ₹83/mo |
| **10,000** | 500 | 0.13 vCPU-h | 3.84 GB | 112,000 | 1.04 CU-h | 50.9 MB | **12.99 cr** | 48 GB-s | **Cloudinary (~52%)** | **₹0** | ₹10,320 est. | ₹83/mo |
| **25,000** | 500 | 0.17 vCPU-h | 9.60 GB | 280,000 | 1.45 CU-h | 50.9 MB | **22.07 cr** | 48 GB-s | **Cloudinary (~88%)** | **₹0** | ₹10,320 est. | ₹83/mo |
| **50,000** | 1,000 | 0.23 vCPU-h | 19.19 GB | 560,000 | 2.12 CU-h | 73.4 MB | **44.15 cr** | 48 GB-s | **Cloudinary EXCEEDED (~177%)** | ~$89/mo* | ₹10,320 est. | ₹83/mo |
| **100,000** | 1,000 | 0.36 vCPU-h | 38.39 GB | **1,120,000** | 3.46 CU-h | 73.4 MB | **74.42 cr** | 48 GB-s | **Cloudinary (~298%) + CDN Req (112%)** | ~$109/mo* | ₹10,320 est. | ₹83/mo |

*\*Note: Up to **~28,000 monthly visitors** (500 products, `400w/800w` `f_auto` responsive images, minimal storefront videos) fits inside **₹0/month** across every single cloud provider. Above ~28k–30k visitors, **Cloudinary 25 credits/30d** is the first quota to exhaust unless showcase video autoplays/large assets are shifted.*

---

## 5. Performance Benchmarks & Target Core Web Vitals

- **Frontend Bundle Discipline:**
  - `Three.js` + `@react-three/fiber` + `@react-three/drei` are lazy-loaded (`next/dynamic({ ssr: false })`) strictly when an explicit 3D `modelUrl` intersects the viewport (`IntersectionObserver`), keeping default product/home bundles lean.
  - Infinite carousels (`InfiniteCarousel.tsx`) use GPU `translate3d`, pause automatically when offscreen (`IntersectionObserver`) or background-tabbed (`document.hidden`), and respect `prefers-reduced-motion`.
  - Standardized Cloudinary discrete widths (`400`, `800`, `1200` + `f_auto,q_auto`) with explicit `srcSet`, `sizes`, `width={800}`, and `height={1000}` prevent Cumulative Layout Shift (`CLS < 0.02`) and cut mobile image transfer by ~45%.
- **Target Budgets:**
  - Lighthouse Performance: `95–100` | Accessibility: `95+` | SEO: `100`
  - LCP: `<= 1.8s` | INP: `<= 120ms` | CLS: `<= 0.05`

---

## 6. WhatsApp Campaign Architecture Without Dedicated Servers

1. Admin queues campaign recipients into Neon `CampaignRecipient` (supporting `12,000+` opted-in rows cleanly).
2. Admin triggers initial async AWS Lambda invocation (`InvocationType: Event`) + enables `yashibridal-campaign-schedule-production` (`rate(5 minutes)`) if batch continuation is needed.
3. Lambda claims up to `100` recipients atomically with PostgreSQL `FOR UPDATE SKIP LOCKED`, processes `concurrency=5` respecting Meta limits without holding long DB transactions, enforces opt-out & suppression checks right before sending, and schedules up to `15` batches per invocation (~2–3 min runtime).
4. Once `remainingQueued == 0`, Lambda finalizes campaign stats and EventBridge schedule should remain **DISABLED** until the next campaign. Zero polling occurs when idle.

---

## 7. Provider Exhaustion Behavior, Cost Protections & Potential Hidden Charges

| Provider | Exhaustion Behavior | Hard Cap? | Hidden Cost Risk & Protection |
|---|---|---|---|
| **AWS Amplify Basic** | Execution/SSR pauses until monthly reset; CDN stops serving past 100 GB / 1M req | **Yes** | Keep builds minimal (path-filtered CI `.github/workflows/deploy-*.yml`) because CI deploys share the 5 vCPU-hr pool if Amplify builds on every commit. |
| **Neon Free** | Compute suspends at 100 CU-hrs or 5 GB egress; writes fail > 1 GB storage (`pg_dump` works) | **Yes** | No automatic bills. Retention cleanup (`AnalyticsEvent` 180d, `Message` 365d) keeps storage well under 1 GB. |
| **Cloudinary Free** | Media uploads/transformations/delivery blocked past 25 credits | **Yes** | Showcase videos consume `1 GB/credit` fast; enforce `400/800/1200` discrete widths + image poster thumbnails instead of inline autoplaying videos. |
| **AWS Lambda / EventBridge / CloudWatch Logs** | **No hard native spending stop** if AWS account has an active payment card | **No** | Mitigated via `ReservedConcurrentExecutions: 2`, `CAMPAIGN_LAMBDA_MAX_BATCHES=15`, CloudWatch `RetentionInDays: 7`, idle Scheduler `DISABLED`, and AWS Budgets at $0.01 / $1.00 alerts. **Important:** AWS Budget emails notify only — they do not auto-halt Lambda invocations; `ReservedConcurrentExecutions` & disabled EventBridge provide execution bounds. |
| **GitHub Actions** | Public repo (`sapnilbiswas/YashiBridal`): unlimited Linux minutes. Private: blocks at 2,000 min/mo | **Yes** | Avoid macOS runners on CI (10x multiplier). |

---

## 8. Graceful Degradation Strategy Near Quota (50% / 75% / 90% / 95%)

Managed in Admin → **Administration → Infrastructure & Cost** (`/infrastructure`):

1. **50% Notice:** Highlight yellow/sky quota badge in Admin Infrastructure Usage dashboard.
2. **75% Warning:** Recommend purging aged `AnalyticsEvent` / `WebhookEvent` rows and switching Cloudinary cards strictly to `w_400` grid previews.
3. **90% High Alert (Auto-Degrade Threshold):** Recommend disabling non-essential live search-as-you-type autocomplete queries (submit-on-Enter only), pausing analytics search event writes, and disabling 3D showcase auto-load until explicit click.
4. **95% Critical Guard:** Freeze bulk non-urgent background tasks, pause non-critical storefront cache purges, and keep security/auth/WhatsApp opt-out webhooks untouched.

---

## 9. Unavoidable External Business Costs (Excluded From ₹0 Hosting)

1. **Custom Domain Registration & DNS Renewal:** ~₹600–₹1,200/year (`.in` / `.com`, ~₹83/month amortized).
2. **Meta WhatsApp Cloud API Conversation Charges (India):**
   - **Customer-initiated `wa.me` product enquiries (storefront button):** ₹0 platform fee; replies inside Meta's 24-hour customer service window are free under Meta's service-conversation rules.
   - **Outbound Marketing Template Campaigns (12,000 recipients):** Estimated ~**₹0.8631 / delivered message** (~**₹10,357** per 12,000-recipient marketing campaign; exact invoice billed directly by Meta Platforms in your WhatsApp Business Account).

---

## 10. When Paid Infrastructure Becomes Mandatory

Upgrade from ₹0 free tiers only when sustained organic demand justifies it:
1. **> ~25,000–30,000 monthly visitors** or heavy video catalogs → Upgrade **Cloudinary Plus ($89/mo)** OR offload showcase videos to lightweight poster+YouTube/external CDN while keeping Cloudinary strictly for product photography.
2. **> 1,000,000 CDN requests/mo or frequent SSR traffic (>5 vCPU-hrs)** → Upgrade **AWS Amplify Pro ($20/mo)** (100 vCPU-hrs, 1 TB transfer).
3. **Database > 1 GB (thousands of campaigns/audit logs) or eliminating 1–2s cold starts** → Upgrade **Neon Launch** (~$0.106/CU-hr + $0.35/GB-month) with configured minimum compute.
