"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Gauge,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sliders,
} from "lucide-react";
import type {
  CostProtectionConfig,
  InfrastructureUsageOverview,
  UsageAlertSeverity,
  UsageMetricSource,
} from "@repo/types";
import {
  Badge,
  type BadgeVariant,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
  Tabs,
  useAdminToast,
} from "../ui";

const SOURCE_BADGE: Record<
  UsageMetricSource,
  { label: string; variant: BadgeVariant }
> = {
  provider_reported: { label: "Provider API", variant: "success" },
  database_measured: { label: "DB Measured", variant: "info" },
  local_estimate: { label: "Local Estimate", variant: "warning" },
  unconfigured: { label: "Not Configured", variant: "neutral" },
};

function severityBarColor(sev: UsageAlertSeverity): string {
  switch (sev) {
    case "critical_95":
      return "bg-red-600";
    case "high_90":
      return "bg-orange-500";
    case "warn_75":
      return "bg-amber-500";
    case "info_50":
      return "bg-sky-600";
    default:
      return "bg-emerald-600";
  }
}

export function InfrastructureUsageClient({
  initialOverview,
  canEditConfig,
}: {
  initialOverview: InfrastructureUsageOverview;
  canEditConfig: boolean;
}) {
  const { pushToast } = useAdminToast();
  const [overview, setOverview] = useState<InfrastructureUsageOverview>(initialOverview);
  const [tab, setTab] = useState<"meters" | "benchmarks" | "protection">("meters");
  const [refreshing, setRefreshing] = useState(false);

  const [config, setConfig] = useState<CostProtectionConfig>(initialOverview.config);
  const [savingConfig, setSavingConfig] = useState(false);

  const [simVisitors, setSimVisitors] = useState<number>(10_000);
  const [simProducts, setSimProducts] = useState<number>(500);
  const [simContacts, setSimContacts] = useState<number>(12_000);

  const simulated = useMemo(() => {
    const visitors = simVisitors;
    const products = simProducts;
    const pageViews = visitors * 3.5;
    const ssrRequests = Math.round(pageViews * 0.08 + visitors * 0.15);
    const amplifyVcpuHours = Number(((360 + ssrRequests * 0.022) / 3600).toFixed(2));
    const amplifyBandwidthGb = Number(((pageViews * 115 * 1024) / 1024 ** 3).toFixed(2));
    const neonCuHours = Number(((1.2 + (ssrRequests / 3600) * 0.45 + 0.35) * 0.5).toFixed(2));
    const neonStorageMb = Number((14 + products * 0.045 + simContacts * 0.0012).toFixed(1));
    const cloudinaryCredits = Number(
      (
        (products * 4 * 0.48) / 1024 +
        (visitors * 0.62) / 1024 +
        Math.max(0.4, (products * 12) / 1000)
      ).toFixed(2)
    );
    const waInr = Math.round(simContacts * 0.86);
    const fitsFree =
      cloudinaryCredits <= 25 &&
      amplifyVcpuHours <= 5 &&
      amplifyBandwidthGb <= 100 &&
      neonCuHours <= 100 &&
      neonStorageMb <= 1024;
    return {
      amplifyVcpuHours,
      amplifyBandwidthGb,
      neonCuHours,
      neonStorageMb,
      cloudinaryCredits,
      waInr,
      fitsFree,
    };
  }, [simVisitors, simProducts, simContacts]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/infrastructure", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to refresh telemetry");
      const next = (await res.json()) as InfrastructureUsageOverview;
      setOverview(next);
      setConfig(next.config);
      pushToast("success", "Infrastructure telemetry refreshed.");
    } catch (err) {
      pushToast(
        "error",
        err instanceof Error ? err.message : "Could not refresh telemetry."
      );
    } finally {
      setRefreshing(false);
    }
  };

  const toggleThreshold = (pct: number) => {
    setConfig((prev) => {
      const exists = prev.warningThresholdsPct.includes(pct);
      const next = exists
        ? prev.warningThresholdsPct.filter((v) => v !== pct)
        : [...prev.warningThresholdsPct, pct];
      if (next.length === 0) return prev;
      return { ...prev, warningThresholdsPct: next.sort((a, b) => a - b) };
    });
  };

  const saveProtectionConfig = async () => {
    setSavingConfig(true);
    try {
      const res = await fetch("/api/infrastructure", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      const json = (await res.json()) as {
        config?: CostProtectionConfig;
        error?: { message?: string };
      };
      if (!res.ok || !json.config) {
        throw new Error(json.error?.message || "Failed to save cost protection config");
      }
      setConfig(json.config);
      pushToast("success", "Cost protection thresholds saved.");
      await handleRefresh();
    } catch (err) {
      pushToast(
        "error",
        err instanceof Error ? err.message : "Failed to save cost protection config."
      );
    } finally {
      setSavingConfig(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Zero-Cost Architecture & Telemetry"
        title="Infrastructure Usage & Cost Protection"
        description="Monitor AWS Amplify, Neon PostgreSQL, Cloudinary, Lambda, EventBridge, and CloudWatch free-tier allowances cleanly with hard-stop guardrails."
        actions={
          <Button
            variant="secondary"
            onClick={handleRefresh}
            disabled={refreshing}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh Telemetry
          </Button>
        }
      />

      {/* Top KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <Card>
          <CardContent className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Est. Cloud Hosting Cost (Mo)
              </p>
              <p className="text-2xl font-semibold mt-1 text-emerald-700 dark:text-emerald-400">
                ₹{overview.estimatedTotalInfraCostInr.toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Free-tier allowances active
              </p>
            </div>
            <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                PostgreSQL Size (Measured)
              </p>
              <p className="text-2xl font-semibold mt-1 text-slate-900 dark:text-slate-100">
                {overview.databaseBreakdown.totalMb} MB
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Of 1,024 MB Neon Free limit
              </p>
            </div>
            <div className="w-9 h-9 rounded-lg bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 flex items-center justify-center shrink-0">
              <Database className="w-4 h-4" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Active Quota Alerts
              </p>
              <p className="text-2xl font-semibold mt-1 text-slate-900 dark:text-slate-100">
                {overview.activeAlerts.length}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Thresholds: {config.warningThresholdsPct.join("%, ")}%
              </p>
            </div>
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                overview.activeAlerts.length > 0
                  ? "bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
              }`}
            >
              <Gauge className="w-4 h-4" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                External WhatsApp + Domain
              </p>
              <p className="text-2xl font-semibold mt-1 text-slate-900 dark:text-slate-100">
                ₹{overview.externalCosts.last30dCampaignMetaSpendInr.toLocaleString("en-IN")}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                30d Meta msgs · Domain ₹{overview.externalCosts.customDomainAnnualInr}/yr
              </p>
            </div>
            <div className="w-9 h-9 rounded-lg bg-[#FBF6F0] dark:bg-[#231D16] text-[#A67C52] dark:text-[#C8A074] flex items-center justify-center shrink-0">
              <ShieldAlert className="w-4 h-4" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Threshold Alerts Banner */}
      {overview.activeAlerts.length > 0 ? (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 space-y-2"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            Free-Tier Warning Threshold Crossed
          </div>
          <ul className="space-y-1 text-xs text-amber-800 dark:text-amber-300">
            {overview.activeAlerts.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-2">
                <span>• {a.message}</span>
                <Badge variant={SOURCE_BADGE[a.source].variant}>
                  {SOURCE_BADGE[a.source].label}
                </Badge>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/20 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-900 dark:text-emerald-200">
          <span className="inline-flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            All monitored services are below the {Math.min(...config.warningThresholdsPct)}% early-warning threshold.
          </span>
          <span className="text-[11px] opacity-80">
            Snapshot:{" "}
            {new Date(overview.generatedAt).toLocaleString("en-IN", {
              dateStyle: "medium",
              timeStyle: "short",
              timeZone: "Asia/Kolkata",
            })}{" "}
            IST
          </span>
        </div>
      )}

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: "meters", label: "Service Quotas & DB", count: overview.services.length },
          { id: "benchmarks", label: "Traffic & Scale Benchmarks", count: overview.benchmarks.length },
          { id: "protection", label: "Alert Thresholds & Guardrails" },
        ]}
      />

      {tab === "meters" ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {overview.services.map((svc) => {
              const badge = SOURCE_BADGE[svc.sourceSummary];
              return (
                <Card key={svc.id}>
                  <CardHeader>
                    <div>
                      <CardTitle>{svc.name}</CardTitle>
                      <CardDescription>{svc.planName}</CardDescription>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={svc.hasHardStop ? "success" : "warning"}>
                        {svc.hasHardStop ? "Hard Stop" : "PAYG Overage Risk"}
                      </Badge>
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-3">
                      {svc.meters.map((meter) => {
                        const mBadge = SOURCE_BADGE[meter.source];
                        return (
                          <div key={meter.key} className="space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="font-medium text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                                {meter.label}
                                <Badge variant={mBadge.variant}>{mBadge.label}</Badge>
                              </span>
                              <span className="font-mono text-slate-600 dark:text-slate-300">
                                {meter.used.toLocaleString("en-IN")} /{" "}
                                {meter.limit.toLocaleString("en-IN")} {meter.unit} (
                                {meter.percentUsed}%)
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                              <div
                                className={`h-full transition-all duration-300 ${severityBarColor(meter.alertLevel)}`}
                                style={{ width: `${Math.min(100, Math.max(2, meter.percentUsed))}%` }}
                              />
                            </div>
                            {meter.note ? (
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                {meter.note}
                              </p>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>

                    <div className="pt-2 border-t border-slate-100 dark:border-[#232936] text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
                      <p>
                        <strong className="text-slate-700 dark:text-slate-300">
                          When exhausted:
                        </strong>{" "}
                        {svc.exhaustionBehavior}
                      </p>
                      {svc.configHint ? <p>{svc.configHint}</p> : null}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>PostgreSQL Storage Breakdown (Live Database Measurement)</CardTitle>
                <CardDescription>
                  Top tables sorted by pg_total_relation_size (includes indexes & TOAST)
                </CardDescription>
              </div>
              <Badge variant="info">DB Measured</Badge>
            </CardHeader>
            <CardContent>
              {overview.databaseBreakdown.tables.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Table size breakdown unavailable in current runtime.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-[#232936] text-slate-500 dark:text-slate-400">
                        <th className="py-2 pr-4 font-semibold">Table Name</th>
                        <th className="py-2 pr-4 font-semibold">Approx Rows</th>
                        <th className="py-2 font-semibold">Size (KB / MB)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#1E2330]">
                      {overview.databaseBreakdown.tables.map((t) => (
                        <tr key={t.tableName}>
                          <td className="py-2 pr-4 font-mono text-slate-800 dark:text-slate-200">
                            {t.tableName}
                          </td>
                          <td className="py-2 pr-4 text-slate-600 dark:text-slate-300">
                            {t.approxRows.toLocaleString("en-IN")}
                          </td>
                          <td className="py-2 font-mono text-slate-700 dark:text-slate-300">
                            {(t.totalBytes / 1024).toFixed(1)} KB (
                            {(t.totalBytes / 1024 ** 2).toFixed(2)} MB)
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      {tab === "benchmarks" ? (
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Interactive Scale Simulator</CardTitle>
                <CardDescription>
                  Estimate free-tier headroom for Yashi Bridal catalog growth & WhatsApp broadcasts
                </CardDescription>
              </div>
              <Badge variant={simulated.fitsFree ? "success" : "warning"}>
                {simulated.fitsFree ? "₹0 Free Tier Viable" : "Exceeds Free Tier"}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <label className="space-y-1 text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    Monthly Storefront Visitors: {simVisitors.toLocaleString("en-IN")}
                  </span>
                  <input
                    type="range"
                    min={1000}
                    max={100000}
                    step={1000}
                    value={simVisitors}
                    onChange={(e) => setSimVisitors(Number(e.target.value))}
                    className="w-full accent-[#2C1810] dark:accent-[#C8A074]"
                  />
                </label>

                <label className="space-y-1 text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    Catalog Products: {simProducts}
                  </span>
                  <input
                    type="range"
                    min={100}
                    max={1000}
                    step={50}
                    value={simProducts}
                    onChange={(e) => setSimProducts(Number(e.target.value))}
                    className="w-full accent-[#2C1810] dark:accent-[#C8A074]"
                  />
                </label>

                <label className="space-y-1 text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    Campaign Contacts / Month: {simContacts.toLocaleString("en-IN")}
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={25000}
                    step={1000}
                    value={simContacts}
                    onChange={(e) => setSimContacts(Number(e.target.value))}
                    className="w-full accent-[#2C1810] dark:accent-[#C8A074]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-2">
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0F1218] border border-slate-200 dark:border-[#232936]">
                  <p className="text-[11px] text-slate-500">Cloudinary</p>
                  <p className="text-sm font-semibold mt-0.5">{simulated.cloudinaryCredits} / 25 cr</p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0F1218] border border-slate-200 dark:border-[#232936]">
                  <p className="text-[11px] text-slate-500">Amplify CPU</p>
                  <p className="text-sm font-semibold mt-0.5">{simulated.amplifyVcpuHours} / 5 hr</p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0F1218] border border-slate-200 dark:border-[#232936]">
                  <p className="text-[11px] text-slate-500">Amplify Transfer</p>
                  <p className="text-sm font-semibold mt-0.5">{simulated.amplifyBandwidthGb} / 100 GB</p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0F1218] border border-slate-200 dark:border-[#232936]">
                  <p className="text-[11px] text-slate-500">Neon Compute</p>
                  <p className="text-sm font-semibold mt-0.5">{simulated.neonCuHours} / 100 CU-h</p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0F1218] border border-slate-200 dark:border-[#232936]">
                  <p className="text-[11px] text-slate-500">Neon Storage</p>
                  <p className="text-sm font-semibold mt-0.5">{simulated.neonStorageMb} / 1024 MB</p>
                </div>
                <div className="p-3 rounded-lg bg-[#FBF6F0] dark:bg-[#231D16] border border-[#E5C89B]/40">
                  <p className="text-[11px] text-[#8E6640] dark:text-[#C8A074]">Meta WhatsApp (Ext)</p>
                  <p className="text-sm font-semibold mt-0.5">₹{simulated.waInr.toLocaleString("en-IN")}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>
                  Verified Benchmark Matrix (1,000 to 100,000 Monthly Visitors)
                </CardTitle>
                <CardDescription>
                  Assumes 12,000-contact monthly campaign + 8% origin SSR / 92% CDN hit ratio
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs whitespace-nowrap">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-[#232936] text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 pr-4 font-semibold">Visitors / Mo</th>
                      <th className="py-2.5 pr-4 font-semibold">Products</th>
                      <th className="py-2.5 pr-4 font-semibold">Cloudinary Credits</th>
                      <th className="py-2.5 pr-4 font-semibold">Amplify CPU / GB</th>
                      <th className="py-2.5 pr-4 font-semibold">Neon CU-h / MB</th>
                      <th className="py-2.5 pr-4 font-semibold">First Bottleneck</th>
                      <th className="py-2.5 font-semibold">Infra Tier Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#1E2330]">
                    {overview.benchmarks.map((row) => (
                      <tr key={row.monthlyVisitors}>
                        <td className="py-2.5 pr-4 font-semibold">
                          {row.monthlyVisitors.toLocaleString("en-IN")}
                        </td>
                        <td className="py-2.5 pr-4">{row.catalogProducts}</td>
                        <td className="py-2.5 pr-4 font-mono">
                          {row.cloudinaryCredits} / 25
                        </td>
                        <td className="py-2.5 pr-4 font-mono">
                          {row.amplifyVcpuHours}h · {row.amplifyBandwidthGb} GB
                        </td>
                        <td className="py-2.5 pr-4 font-mono">
                          {row.neonCuHours}h · {row.neonStorageMb} MB
                        </td>
                        <td className="py-2.5 pr-4">{row.firstBottleneck}</td>
                        <td className="py-2.5">
                          <Badge variant={row.fitsZeroCostFreeTier ? "success" : "warning"}>
                            {row.fitsZeroCostFreeTier
                              ? "₹0 / mo"
                              : `~$${row.estimatedInfraUsd}/mo`}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-3">
                {overview.externalCosts.note}
              </p>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {tab === "protection" ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Warning Thresholds & Graceful Degradation</CardTitle>
                <CardDescription>
                  Persist usage alert thresholds and automatic non-essential feature throttling
                </CardDescription>
              </div>
              <Sliders className="w-4 h-4 text-slate-400" />
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Alert Threshold Percentages
                </p>
                <div className="flex flex-wrap gap-2">
                  {[50, 75, 90, 95].map((pct) => {
                    const active = config.warningThresholdsPct.includes(pct);
                    return (
                      <button
                        key={pct}
                        type="button"
                        disabled={!canEditConfig}
                        onClick={() => toggleThreshold(pct)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                          active
                            ? "bg-[#2C1810] dark:bg-[#C8A074] text-white dark:text-[#0B0D11] border-transparent"
                            : "bg-white dark:bg-[#0F1218] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-[#232936]"
                        }`}
                      >
                        {pct}% Limit
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    Degradation Policy
                  </span>
                  <select
                    disabled={!canEditConfig}
                    value={config.degradationMode}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        degradationMode: e.target.value as CostProtectionConfig["degradationMode"],
                      }))
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-[#232936] bg-white dark:bg-[#0F1218]"
                  >
                    <option value="auto">Automatic near quota</option>
                    <option value="manual">Warn only (manual)</option>
                    <option value="off">Disabled</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    Custom Domain Annual Fee (INR)
                  </span>
                  <input
                    type="number"
                    disabled={!canEditConfig}
                    value={config.customDomainAnnualInr}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        customDomainAnnualInr: Number(e.target.value) || 0,
                      }))
                    }
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-[#232936] bg-white dark:bg-[#0F1218]"
                  />
                </label>
              </div>

              {canEditConfig ? (
                <div className="pt-2">
                  <Button
                    variant="primary"
                    onClick={saveProtectionConfig}
                    disabled={savingConfig}
                  >
                    {savingConfig ? "Saving..." : "Save Protection Settings"}
                  </Button>
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  Only SUPER_ADMIN accounts can update cost protection configuration.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Non-Bypassable Cost Guardrails & Billing Reality</CardTitle>
                <CardDescription>
                  Documented behavior when free-tier allowances are exhausted
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <div className="p-3 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/40">
                <p className="font-semibold text-emerald-900 dark:text-emerald-200">
                  Services With Hard Zero-Overage Stops
                </p>
                <p className="mt-1">
                  AWS Amplify Basic, Neon Free, Cloudinary Free, and GitHub Free (private) pause or
                  block operations automatically at 100% quota instead of auto-charging overages.
                </p>
              </div>
              <div className="p-3 rounded-lg bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40">
                <p className="font-semibold text-amber-900 dark:text-amber-200">
                  Services Without Hard Native Caps (AWS Budgets Required)
                </p>
                <p className="mt-1">
                  AWS Lambda, EventBridge Scheduler, and CloudWatch Logs bill PAYG rates if an
                  account card is attached and Always-Free caps are crossed. Budget email notifications
                  alert early but do not stop execution; enforce hard concurrency via{" "}
                  <code>ReservedConcurrentExecutions: 2</code> and keep EventBridge DISABLED when
                  idle.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
