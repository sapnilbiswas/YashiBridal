import React from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { listCampaigns } from "@repo/services";
import { formatINR } from "@repo/utils";
import { requireDashboardUser } from "@/lib/admin-auth";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function CampaignsListPage() {
  await requireDashboardUser(["ADMIN", "CAMPAIGN_MANAGER", "ANALYST"]);
  const { items, total } = await listCampaigns(1, 30);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Marketing"
        title={`WhatsApp Campaigns (${total})`}
        description="Durable PostgreSQL-queued campaigns supporting 12,000+ recipients with pause, resume, cancellation, and delivery tracking."
        actions={
          <Link
            href="/campaigns/create"
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#2C1810] dark:bg-[#C8A074] text-white dark:text-[#0B0D11] text-xs font-medium hover:opacity-95"
          >
            <Plus className="w-3.5 h-3.5" /> Create Campaign
          </Link>
        }
      />

      {items.length === 0 ? (
        <EmptyState
          title="No WhatsApp campaigns yet"
          description="Use the 7-step campaign wizard to validate opted-in contacts, preview templates, and schedule broadcasts."
          action={
            <Link
              href="/campaigns/create"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2C1810] text-white text-xs font-medium"
            >
              <Plus className="w-3.5 h-3.5" /> Launch First Campaign
            </Link>
          }
        />
      ) : (
        <>
          <Card className="hidden md:block overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 dark:bg-[#0F1218] border-b border-slate-200 dark:border-[#232936] text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Campaign</th>
                    <th className="px-4 py-3">Template</th>
                    <th className="px-4 py-3">Eligible</th>
                    <th className="px-4 py-3">Est. Cost</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#232936]">
                  {items.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="px-4 py-3">
                        <Link
                          href={`/campaigns/${c.id}`}
                          className="font-medium text-slate-900 dark:text-white hover:text-[#A67C52]"
                        >
                          {c.name}
                        </Link>
                        {c.isDryRun ? (
                          <Badge variant="neutral" className="ml-2">
                            DRY RUN
                          </Badge>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-xs font-mono text-slate-500">
                        {c.template.name}
                      </td>
                      <td className="px-4 py-3 text-xs">{c.eligibleCount.toLocaleString("en-IN")}</td>
                      <td className="px-4 py-3 text-xs">{formatINR(c.estimatedCostPaise)}</td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            c.status === "FAILED"
                              ? "danger"
                              : c.status === "COMPLETED"
                              ? "success"
                              : c.status === "RUNNING"
                              ? "gold"
                              : "neutral"
                          }
                        >
                          {c.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/campaigns/${c.id}`}
                          className="text-xs font-medium text-[#A67C52] hover:underline"
                        >
                          Analytics &amp; Controls →
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="md:hidden space-y-3">
            {items.map((c) => (
              <Card key={c.id} className="p-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={`/campaigns/${c.id}`}
                      className="text-sm font-semibold truncate block"
                    >
                      {c.name}
                    </Link>
                    <p className="text-xs font-mono text-slate-500 truncate">{c.template.name}</p>
                  </div>
                  <Badge
                    variant={
                      c.status === "FAILED"
                        ? "danger"
                        : c.status === "COMPLETED"
                        ? "success"
                        : "neutral"
                    }
                  >
                    {c.status}
                  </Badge>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-[#232936] text-xs">
                  <span>
                    {c.eligibleCount.toLocaleString("en-IN")} recipients ·{" "}
                    {formatINR(c.estimatedCostPaise)}
                  </span>
                  <Link href={`/campaigns/${c.id}`} className="text-[#A67C52] font-medium">
                    Manage →
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
