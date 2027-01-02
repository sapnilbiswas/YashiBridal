import React from "react";
import { getInfrastructureUsageOverview } from "@repo/services";
import { requireDashboardUser } from "@/lib/admin-auth";
import { InfrastructureUsageClient } from "@/components/infrastructure/InfrastructureUsageClient";

export const dynamic = "force-dynamic";

export default async function InfrastructureUsagePage() {
  const user = await requireDashboardUser(["SUPER_ADMIN"]);
  const overview = await getInfrastructureUsageOverview();

  return (
    <InfrastructureUsageClient
      initialOverview={overview}
      canEditConfig={user.role === "SUPER_ADMIN"}
    />
  );
}
