import React from "react";
import { listAuditLogs } from "@repo/services";
import { requireDashboardUser } from "@/lib/admin-auth";
import { AuditLogsClient } from "@/components/settings/AuditLogsClient";

export const dynamic = "force-dynamic";

export default async function AdminAuditLogsPage() {
  await requireDashboardUser(["SUPER_ADMIN", "ANALYST"]);
  const res = await listAuditLogs({ page: 1, pageSize: 25 });

  return (
    <AuditLogsClient
      initialItems={res.items.map((l) => ({
        id: l.id,
        actorEmail: l.actorEmail,
        action: l.action,
        resourceType: l.resourceType,
        resourceId: l.resourceId,
        metadata: (l.metadata ?? {}) as Record<string, unknown>,
        createdAt: l.createdAt.toISOString(),
      }))}
      initialTotal={res.total}
      initialTotalPages={res.totalPages}
    />
  );
}
