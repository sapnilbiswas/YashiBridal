"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, Pause, Play, XCircle } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { formatINR } from "@repo/utils";
import { useAdminTheme } from "../providers/ThemeProvider";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, PageHeader, Select } from "../ui";

interface CampaignAnalyticsPayload {
  campaign: {
    id: string;
    name: string;
    status: string;
    isDryRun: boolean;
    eligibleCount: number;
    estimatedCostPaise: number;
    template: { name: string; category: string };
  };
  counts: Record<string, number>;
  metrics: {
    eligibleCount: number;
    submittedTotal: number;
    deliveredTotal: number;
    readTotal: number;
    failedTotal: number;
    submissionRate: number;
    deliveryRate: number;
    readRate: number;
    failureRate: number;
    referralVisits: number;
    enquiryClicks: number;
  };
  failureReasons: Array<{ code: string; reason: string; count: number }>;
}

interface RecipientRow {
  id: string;
  recipientName: string;
  recipientPhone: string;
  status: string;
  attemptCount: number;
  providerMessageId: string | null;
  failureReason: string | null;
}

export function CampaignDetailClient({
  initialAnalytics,
  initialRecipients,
  initialTotalRecipients,
}: {
  initialAnalytics: CampaignAnalyticsPayload;
  initialRecipients: RecipientRow[];
  initialTotalRecipients: number;
}) {
  const { theme } = useAdminTheme();
  const isDark = theme === "dark";

  const [data, setData] = useState(initialAnalytics);
  const [recipients, setRecipients] = useState(initialRecipients);
  const [totalRecipients, setTotalRecipients] = useState(initialTotalRecipients);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const refresh = async (p = page, st = statusFilter, q = search) => {
    const [aRes, rRes] = await Promise.all([
      fetch(`/api/campaigns/${data.campaign.id}/analytics`),
      fetch(
        `/api/campaigns/${data.campaign.id}/recipients?page=${p}&pageSize=25${
          st ? `&status=${st}` : ""
        }${q ? `&search=${encodeURIComponent(q)}` : ""}`
      ),
    ]);
    if (aRes.ok) setData(await aRes.json());
    if (rRes.ok) {
      const rJson = (await rRes.json()) as { items: RecipientRow[]; total: number };
      setRecipients(rJson.items);
      setTotalRecipients(rJson.total);
    }
  };

  useEffect(() => {
    if (data.campaign.status !== "RUNNING" && data.campaign.status !== "QUEUED") {
      return;
    }
    const timer = setInterval(() => {
      if (!document.hidden) {
        void refresh();
      }
    }, 4000);
    return () => clearInterval(timer);
  }, [data.campaign.status, page, statusFilter, search]);

  const handleAction = async (action: "pause" | "resume" | "cancel") => {
    if (
      action === "cancel" &&
      !window.confirm("Cancel all remaining unsent recipients in this campaign?")
    ) {
      return;
    }
    const res = await fetch(`/api/campaigns/${data.campaign.id}/${action}`, {
      method: "POST",
    });
    if (res.ok) await refresh();
  };

  const chartData = [
    { stage: "Queued", count: data.counts.QUEUED ?? 0 },
    { stage: "Submitted", count: data.metrics.submittedTotal },
    { stage: "Delivered", count: data.metrics.deliveredTotal },
    { stage: "Read", count: data.metrics.readTotal },
    { stage: "Failed", count: data.metrics.failedTotal },
    { stage: "Skipped", count: data.counts.SKIPPED ?? 0 },
  ];

  const processed =
    data.metrics.submittedTotal + data.metrics.failedTotal + (data.counts.SKIPPED ?? 0);
  const progressPct =
    data.metrics.eligibleCount > 0
      ? Math.min(100, Math.round((processed / data.metrics.eligibleCount) * 100))
      : 0;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <Link href="/campaigns" className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white">
          <ArrowLeft className="w-3.5 h-3.5" /> All Campaigns
        </Link>
      </div>

      <PageHeader
        eyebrow={`Template: ${data.campaign.template.name} · Est. ${formatINR(
          data.campaign.estimatedCostPaise
        )}`}
        title={data.campaign.name}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={
                data.campaign.status === "FAILED"
                  ? "danger"
                  : data.campaign.status === "COMPLETED"
                  ? "success"
                  : "gold"
              }
            >
              {data.campaign.status}
            </Badge>
            {data.campaign.status === "RUNNING" ? (
              <Button type="button" variant="outline" size="sm" onClick={() => void handleAction("pause")}>
                <Pause className="w-3.5 h-3.5" /> Pause
              </Button>
            ) : null}
            {data.campaign.status === "PAUSED" ? (
              <Button type="button" size="sm" onClick={() => void handleAction("resume")}>
                <Play className="w-3.5 h-3.5" /> Resume
              </Button>
            ) : null}
            {["RUNNING", "PAUSED", "SCHEDULED", "QUEUED"].includes(data.campaign.status) ? (
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => void handleAction("cancel")}
              >
                <XCircle className="w-3.5 h-3.5" /> Cancel Unsent
              </Button>
            ) : null}
            <a
              href={`/api/campaigns/${data.campaign.id}/export`}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#13161D] text-xs font-medium hover:bg-slate-50"
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </a>
          </div>
        }
      />

      {/* Progress Bar */}
      <Card>
        <CardContent className="p-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium">Campaign Queue Progress</span>
            <span className="font-mono text-slate-500">
              {processed.toLocaleString("en-IN")} / {data.metrics.eligibleCount.toLocaleString("en-IN")}{" "}
              ({progressPct}%)
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-[#A67C52] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Eligible</p>
            <p className="text-xl font-semibold mt-1">{data.metrics.eligibleCount.toLocaleString("en-IN")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Submitted</p>
            <p className="text-xl font-semibold mt-1">{data.metrics.submissionRate.toFixed(1)}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Delivered (of Submitted)</p>
            <p className="text-xl font-semibold mt-1">{data.metrics.deliveryRate.toFixed(1)}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Read (of Delivered)*</p>
            <p className="text-xl font-semibold mt-1">{data.metrics.readRate.toFixed(1)}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Failed</p>
            <p className="text-xl font-semibold text-red-600 dark:text-red-400 mt-1">
              {data.metrics.failedTotal}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-8">
          <CardHeader>
            <CardTitle>Recipient Status Funnel</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? "#232936" : "#E2E8F0"} />
                  <XAxis dataKey="stage" tick={{ fontSize: 11, fill: isDark ? "#94A3B8" : "#64748B" }} />
                  <YAxis tick={{ fontSize: 11, fill: isDark ? "#94A3B8" : "#64748B" }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? "#13161D" : "#FFFFFF",
                      borderColor: isDark ? "#232936" : "#E2E8F0",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="count" fill={isDark ? "#C8A074" : "#2C1810"} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="text-[11px] text-slate-500">
              *Read tracking depends on recipient WhatsApp privacy settings and Meta webhook delivery.
            </p>
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Failure Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            {data.failureReasons.length === 0 ? (
              <p className="text-xs text-slate-500">No failures recorded.</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-[#232936] text-xs">
                {data.failureReasons.map((f) => (
                  <li key={`${f.code}-${f.reason}`} className="py-2 flex justify-between gap-2">
                    <span>
                      <strong>{f.code}:</strong> {f.reason}
                    </span>
                    <Badge variant="danger">{f.count}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recipients ({totalRecipients.toLocaleString("en-IN")})</CardTitle>
          <div className="flex flex-wrap gap-2">
            <Input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                void refresh(1, statusFilter, e.target.value);
              }}
              placeholder="Search name or phone..."
              className="w-48 h-8 text-xs"
            />
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                void refresh(1, e.target.value, search);
              }}
              className="w-40 h-8 text-xs"
            >
              <option value="">All Statuses</option>
              <option value="QUEUED">QUEUED</option>
              <option value="SUBMITTED">SUBMITTED</option>
              <option value="SENT">SENT</option>
              <option value="DELIVERED">DELIVERED</option>
              <option value="READ">READ</option>
              <option value="FAILED">FAILED</option>
              <option value="SKIPPED">SKIPPED</option>
              <option value="CANCELLED">CANCELLED</option>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-[#0F1218] border-b border-slate-200 dark:border-[#232936] uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2">Recipient</th>
                  <th className="px-3 py-2">Phone</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Attempts</th>
                  <th className="px-3 py-2">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#232936]">
                {recipients.map((r) => (
                  <tr key={r.id}>
                    <td className="px-3 py-2 font-medium">{r.recipientName}</td>
                    <td className="px-3 py-2 font-mono">{r.recipientPhone}</td>
                    <td className="px-3 py-2">
                      <Badge variant={r.status === "FAILED" ? "danger" : r.status === "READ" || r.status === "DELIVERED" ? "success" : "neutral"}>
                        {r.status}
                      </Badge>
                    </td>
                    <td className="px-3 py-2">{r.attemptCount}</td>
                    <td className="px-3 py-2 text-slate-500 truncate max-w-xs">
                      {r.failureReason || r.providerMessageId || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-between items-center text-xs text-slate-500">
            <span>Page {page}</span>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => {
                  const next = page - 1;
                  setPage(next);
                  void refresh(next);
                }}
              >
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page * 25 >= totalRecipients}
                onClick={() => {
                  const next = page + 1;
                  setPage(next);
                  void refresh(next);
                }}
              >
                Next
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
