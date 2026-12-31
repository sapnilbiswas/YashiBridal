"use client";

import React, { useState } from "react";
import { Download } from "lucide-react";
import { formatINR } from "@repo/utils";
import { OverviewTrendsChart } from "../charts/OverviewTrendsChart";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, PageHeader } from "../ui";

interface AnalyticsData {
  catalogue: {
    productViews: number;
    categoryViews: number;
    searchCount: number;
    whatsappOrderClicks: number;
    mostViewedProducts: Array<{
      product?: { id: string; name: string; slug: string };
      count: number;
    }>;
    mostEnquiredProducts: Array<{
      product?: { id: string; name: string; slug: string };
      count: number;
    }>;
  };
  whatsapp: {
    messagesSent: number;
    messagesDelivered: number;
    messagesRead: number;
    failedMessages: number;
    deliveryRate: number;
    estimatedCampaignCostPaise: number;
  };
  trends: Array<{ date: string; views: number; enquiries: number }>;
}

export function AnalyticsClient({ initialData }: { initialData: AnalyticsData }) {
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [data, setData] = useState<AnalyticsData>(initialData);
  const [loading, setLoading] = useState(false);

  const switchWindow = async (nextDays: 7 | 30 | 90) => {
    setDays(nextDays);
    setLoading(true);
    try {
      const res = await fetch(`/api/analytics?days=${nextDays}`);
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  };

  const exportCsv = () => {
    const header = "date,product_views,whatsapp_enquiry_clicks\n";
    const rows = data.trends.map((r) => `${r.date},${r.views},${r.enquiries}`).join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `yashi-analytics-${days}d.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Performance & Attribution"
        title="Storefront & Campaign Analytics"
        description="First-party catalogue discovery events and WhatsApp Cloud API delivery metrics. Clicks are enquiry intent, never automated sales."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {([7, 30, 90] as const).map((w) => (
              <Button
                key={w}
                type="button"
                size="sm"
                variant={days === w ? "primary" : "outline"}
                onClick={() => void switchWindow(w)}
                disabled={loading}
              >
                {w}d
              </Button>
            ))}
            <Button type="button" size="sm" variant="outline" onClick={exportCsv}>
              <Download className="w-3.5 h-3.5" /> Export CSV
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {[
          { label: `Product Views (${days}d)`, value: data.catalogue.productViews.toLocaleString("en-IN") },
          { label: `Category Views (${days}d)`, value: data.catalogue.categoryViews.toLocaleString("en-IN") },
          { label: `Searches (${days}d)`, value: data.catalogue.searchCount.toLocaleString("en-IN") },
          { label: `WhatsApp Clicks (${days}d)`, value: data.catalogue.whatsappOrderClicks.toLocaleString("en-IN") },
          { label: "Delivered / Read", value: `${data.whatsapp.messagesDelivered} / ${data.whatsapp.messagesRead}` },
          { label: "Est. Campaign Spend", value: formatINR(data.whatsapp.estimatedCampaignCostPaise) },
        ].map((card) => (
          <Card key={card.label}>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">{card.label}</p>
              <p className="text-xl font-semibold mt-1 text-slate-900 dark:text-white">
                {card.value}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{days}-Day Discovery &amp; WhatsApp Enquiry Trend</CardTitle>
          <Badge variant="gold">Delivery Rate: {data.whatsapp.deliveryRate}%</Badge>
        </CardHeader>
        <CardContent>
          <OverviewTrendsChart data={data.trends} />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card>
          <CardHeader>
            <CardTitle>Most Viewed Products ({days}d)</CardTitle>
          </CardHeader>
          <CardContent>
            {data.catalogue.mostViewedProducts.length === 0 ? (
              <p className="text-xs text-slate-500">No product views in this window.</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-[#232936] text-xs sm:text-sm">
                {data.catalogue.mostViewedProducts.map((row) => (
                  <li key={row.product!.id} className="py-2.5 flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{row.product!.name}</span>
                    <Badge variant="neutral">{row.count} views</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Most Enquired on WhatsApp ({days}d)</CardTitle>
          </CardHeader>
          <CardContent>
            {data.catalogue.mostEnquiredProducts.length === 0 ? (
              <p className="text-xs text-slate-500">No WhatsApp enquiry clicks in this window.</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-[#232936] text-xs sm:text-sm">
                {data.catalogue.mostEnquiredProducts.map((row) => (
                  <li key={row.product!.id} className="py-2.5 flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{row.product!.name}</span>
                    <Badge variant="gold">{row.count} clicks</Badge>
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
