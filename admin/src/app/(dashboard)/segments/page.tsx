import React from "react";
import { listContactTags, listSegmentsWithCounts } from "@repo/services";
import { requireDashboardUser } from "@/lib/admin-auth";
import { SegmentsManager } from "@/components/contacts/SegmentsManager";

export const dynamic = "force-dynamic";

export default async function AdminSegmentsPage() {
  await requireDashboardUser(["ADMIN", "CAMPAIGN_MANAGER", "ANALYST"]);
  const [segments, tags] = await Promise.all([
    listSegmentsWithCounts(),
    listContactTags(),
  ]);

  return (
    <SegmentsManager
      initialSegments={segments.map((s) => ({
        ...s,
        rules: (s.rules ?? {}) as Record<string, unknown>,
      }))}
      tags={tags.map((t) => ({ id: t.id, name: t.name }))}
    />
  );
}
