import React from "react";
import Link from "next/link";
import {
  Package,
  FolderTree,
  Users,
  CheckCircle2,
  Megaphone,
  TrendingUp,
  Eye,
  MessageCircle,
  AlertTriangle,
  Plus,
  Palette,
  Globe,
  CalendarClock,
  Activity,
} from "lucide-react";
import { getAdminDashboardOverview } from "@repo/services";
import { formatINR } from "@repo/utils";
import { OverviewTrendsChart } from "@/components/charts/OverviewTrendsChart";
import { Badge, Card, CardContent, CardHeader, CardTitle, PageHeader } from "@/components/ui";
import { requireDashboardUser } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireDashboardUser();
  const resolvedParams = searchParams ? await searchParams : {};
  const forbiddenNotice = resolvedParams.forbidden === "1";
  const canManageStorefront =
    user.role === "SUPER_ADMIN" || user.role === "CATALOG_MANAGER";
  const data = await getAdminDashboardOverview(30);

  const primaryKpis = [
    {
      label: "Published Products",
      value: `${data.catalogue.activeProducts} / ${data.catalogue.totalProducts}`,
      sub: `${data.catalogue.inactiveProducts} inactive draft(s)`,
      icon: Package,
      href: "/products",
    },
    {
      label: "Categories & Edits",
      value: `${data.catalogue.totalCategories} / ${data.catalogue.totalCollections}`,
      sub: "Active storefront taxonomy",
      icon: FolderTree,
      href: "/categories",
    },
    {
      label: "Total Contacts",
      value: data.whatsapp.totalContacts.toLocaleString("en-IN"),
      sub: `${data.whatsapp.optedOutContacts} unsubscribed · ${data.whatsapp.suppressedContacts} suppressed`,
      icon: Users,
      href: "/contacts",
    },
    {
      label: "Marketing-Eligible",
      value: data.whatsapp.optedInContacts.toLocaleString("en-IN"),
      sub: "Verified opt-in recipients",
      icon: CheckCircle2,
      href: "/segments",
    },
    {
      label: "Active / Scheduled Campaigns",
      value: `${data.whatsapp.activeCampaigns} / ${data.whatsapp.scheduledCampaigns}`,
      sub: `${data.whatsapp.totalCampaigns} total campaigns`,
      icon: Megaphone,
      href: "/campaigns",
    },
    {
      label: "Delivery Rate",
      value: `${data.whatsapp.deliveryRate}%`,
      sub: `${data.whatsapp.messagesDelivered} delivered · ${data.whatsapp.messagesRead} read`,
      icon: TrendingUp,
      href: "/campaigns",
    },
    {
      label: "Product Views (30d)",
      value: data.catalogue.productViews.toLocaleString("en-IN"),
      sub: `${data.catalogue.searchCount.toLocaleString("en-IN")} searches recorded`,
      icon: Eye,
      href: "/analytics",
    },
    {
      label: "WhatsApp Enquiry Clicks",
      value: data.catalogue.whatsappOrderClicks.toLocaleString("en-IN"),
      sub: `Est. campaign spend ${formatINR(data.whatsapp.estimatedCampaignCostPaise)}`,
      icon: MessageCircle,
      href: "/analytics",
    },
  ];

  return (
    <div className="space-y-6">
      {forbiddenNotice ? (
        <div
          role="alert"
          className="rounded-lg border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-xs text-amber-900 dark:text-amber-200"
        >
          Your administrator role does not have access to Storefront or Super Admin settings. Contact the store owner if you need elevated permissions.
        </div>
      ) : null}
      <PageHeader
        eyebrow="Operations Overview"
        title="Yashi Bridal Command Center"
        description="Real PostgreSQL storefront discovery, contact consent, and WhatsApp Cloud API metrics."
        actions={
          <>
            <Link
              href="/products/new"
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#13161D] text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> New Product
            </Link>
            {canManageStorefront ? (
              <>
                <Link
                  href="/appearance"
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#13161D] text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <Palette className="w-3.5 h-3.5" /> Homepage Sections
                </Link>
                <Link
                  href="/seo"
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#13161D] text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <Globe className="w-3.5 h-3.5" /> SEO Report
                </Link>
              </>
            ) : null}
            <Link
              href="/campaigns/create"
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#2C1810] dark:bg-[#C8A074] text-white dark:text-[#0B0D11] text-xs font-medium hover:opacity-95 transition-opacity"
            >
              <Megaphone className="w-3.5 h-3.5" /> New Campaign
            </Link>
          </>
        }
      />

      {data.failedCampaigns.length > 0 ? (
        <div
          role="alert"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/90 dark:bg-red-950/30 text-red-900 dark:text-red-200"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            <div className="text-xs">
              <p className="font-semibold">
                {data.failedCampaigns.length} Failed WhatsApp Campaign Alert(s)
              </p>
              <p className="opacity-90 mt-0.5">
                {data.failedCampaigns.map((c) => c.name).join(", ")}
              </p>
            </div>
          </div>
          <Link
            href={`/campaigns/${data.failedCampaigns[0]!.id}`}
            className="text-xs font-semibold underline shrink-0"
          >
            Inspect Campaign →
          </Link>
        </div>
      ) : null}

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        {primaryKpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Link key={kpi.label} href={kpi.href} className="group block">
              <Card className="h-full transition-colors group-hover:border-[#A67C52]/70 dark:group-hover:border-[#C8A074]/60">
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                      {kpi.label}
                    </span>
                    <span className="w-7 h-7 rounded-lg bg-[#F5EFE6] dark:bg-[#C8A074]/15 text-[#78532F] dark:text-[#C8A074] flex items-center justify-center shrink-0">
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <p className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                    {kpi.value}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {kpi.sub}
                  </p>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Discovery Chart & Most Viewed / Enquired */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-8">
          <CardHeader>
            <div>
              <CardTitle>Storefront Discovery vs WhatsApp Clicks (30d)</CardTitle>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Enquiry clicks represent customer WhatsApp intent, never automated sales.
              </p>
            </div>
            <Link href="/analytics" className="text-xs font-medium text-[#A67C52] hover:underline">
              Full Analytics →
            </Link>
          </CardHeader>
          <CardContent>
            <OverviewTrendsChart data={data.trends} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Top Enquired &amp; Viewed Pieces</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-slate-400 mb-2">
                Most Enquired on WhatsApp
              </p>
              {data.catalogue.mostEnquiredProducts.length === 0 ? (
                <p className="text-xs text-slate-500">No enquiry clicks recorded yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-[#232936] text-xs">
                  {data.catalogue.mostEnquiredProducts.map((item) => (
                    <li key={item.product!.id} className="py-2 flex items-center justify-between gap-2">
                      <Link
                        href={`/products/${item.product!.id}`}
                        className="truncate font-medium hover:text-[#A67C52]"
                      >
                        {item.product!.name}
                      </Link>
                      <Badge variant="gold">{item.count} clicks</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <p className="text-[11px] uppercase tracking-wider font-semibold text-slate-400 mb-2">
                Most Viewed Products
              </p>
              {data.catalogue.mostViewedProducts.length === 0 ? (
                <p className="text-xs text-slate-500">No product views recorded yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-[#232936] text-xs">
                  {data.catalogue.mostViewedProducts.map((item) => (
                    <li key={item.product!.id} className="py-2 flex items-center justify-between gap-2">
                      <Link
                        href={`/products/${item.product!.id}`}
                        className="truncate font-medium hover:text-[#A67C52]"
                      >
                        {item.product!.name}
                      </Link>
                      <Badge variant="neutral">{item.count} views</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Upcoming Campaigns, Recent Campaigns & Recent Admin Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-[#A67C52]" />
              Upcoming Scheduled Campaigns
            </CardTitle>
            <Link href="/campaigns" className="text-xs text-[#A67C52] hover:underline">
              All
            </Link>
          </CardHeader>
          <CardContent>
            {data.upcomingCampaigns.length === 0 ? (
              <p className="text-xs text-slate-500">No campaigns currently scheduled.</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-[#232936] text-xs">
                {data.upcomingCampaigns.map((camp) => (
                  <li key={camp.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={`/campaigns/${camp.id}`}
                        className="font-medium hover:underline block truncate"
                      >
                        {camp.name}
                      </Link>
                      <p className="text-[11px] text-slate-500 truncate">
                        {camp.scheduledAt ? camp.scheduledAt.toISOString().slice(0, 16) : "Pending"} ·{" "}
                        {camp.template.name}
                      </p>
                    </div>
                    <Badge variant="info">{camp.eligibleCount}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#A67C52]" />
              Recent Campaigns &amp; Inbox
            </CardTitle>
            <Link href="/messages" className="text-xs text-[#A67C52] hover:underline">
              Inbox
            </Link>
          </CardHeader>
          <CardContent className="space-y-4">
            {data.recentCampaigns.length === 0 ? (
              <p className="text-xs text-slate-500">No campaigns created yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-[#232936] text-xs">
                {data.recentCampaigns.slice(0, 4).map((camp) => (
                  <li key={camp.id} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={`/campaigns/${camp.id}`}
                        className="font-medium hover:underline block truncate"
                      >
                        {camp.name}
                      </Link>
                      <p className="text-[11px] text-slate-500 truncate">
                        {camp.eligibleCount.toLocaleString("en-IN")} recipients
                      </p>
                    </div>
                    <Badge
                      variant={
                        camp.status === "FAILED"
                          ? "danger"
                          : camp.status === "COMPLETED"
                          ? "success"
                          : "neutral"
                      }
                    >
                      {camp.status}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#A67C52]" />
              Recent Admin Activity
            </CardTitle>
            <Link href="/audit-logs" className="text-xs text-[#A67C52] hover:underline">
              Audit Logs
            </Link>
          </CardHeader>
          <CardContent>
            {data.recentAuditLogs.length === 0 ? (
              <p className="text-xs text-slate-500">No administrative actions logged yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-[#232936] text-xs">
                {data.recentAuditLogs.slice(0, 5).map((log) => (
                  <li key={log.id} className="py-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] font-medium truncate">{log.action}</p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {log.actorEmail ?? "System"} · {log.resourceType}
                      </p>
                    </div>
                    <span className="text-[10px] text-slate-400 shrink-0">
                      {log.createdAt.toISOString().slice(5, 16).replace("T", " ")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
