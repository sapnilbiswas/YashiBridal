import React from "react";
import { listTemplates } from "@repo/services";
import { requireDashboardUser } from "@/lib/admin-auth";
import { TemplatesManager } from "@/components/templates/TemplatesManager";

export const dynamic = "force-dynamic";

export default async function AdminTemplatesPage() {
  await requireDashboardUser(["ADMIN", "CAMPAIGN_MANAGER", "ANALYST"]);
  const items = await listTemplates(false);

  return (
    <TemplatesManager
      initialTemplates={items.map((t) => ({
        ...t,
        variables: (t.variables as string[]) ?? [],
        lastSyncedAt: t.lastSyncedAt?.toISOString() ?? null,
      }))}
    />
  );
}
