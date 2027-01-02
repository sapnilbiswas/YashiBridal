import React from "react";
import {
  getStoreSettings,
  listContactTags,
  listSegmentsWithCounts,
  listTemplates,
} from "@repo/services";
import { requireDashboardUser } from "@/lib/admin-auth";
import { CampaignWizard } from "@/components/campaigns/CampaignWizard";

export const dynamic = "force-dynamic";

export default async function CreateCampaignPage() {
  await requireDashboardUser(["ADMIN", "CAMPAIGN_MANAGER"]);
  const [templates, tags, segments, settings] = await Promise.all([
    listTemplates(true),
    listContactTags(),
    listSegmentsWithCounts(),
    getStoreSettings(),
  ]);

  return (
    <CampaignWizard
      templates={templates.map((t) => ({
        ...t,
        variables: (t.variables as string[]) ?? [],
      }))}
      tags={tags.map((t) => ({ id: t.id, name: t.name }))}
      segments={segments.map((s) => ({
        id: s.id,
        name: s.name,
        matchingCount: s.matchingCount,
      }))}
      defaultTimezone={settings.campaignTimezone}
      maxBudgetPaise={settings.campaignMaxBudgetPaise}
    />
  );
}
