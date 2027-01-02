import React from "react";
import { notFound } from "next/navigation";
import { getCampaignAnalytics, listCampaignRecipients } from "@repo/services";
import { requireDashboardUser } from "@/lib/admin-auth";
import { CampaignDetailClient } from "@/components/campaigns/CampaignDetailClient";

export const dynamic = "force-dynamic";

export default async function CampaignDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireDashboardUser(["ADMIN", "CAMPAIGN_MANAGER", "ANALYST"]);
  const { id } = await params;

  const [analytics, recipients] = await Promise.all([
    getCampaignAnalytics(id),
    listCampaignRecipients({ campaignId: id, page: 1, pageSize: 25 }),
  ]);

  if (!analytics) notFound();

  return (
    <CampaignDetailClient
      initialAnalytics={analytics}
      initialRecipients={recipients.items}
      initialTotalRecipients={recipients.total}
    />
  );
}
