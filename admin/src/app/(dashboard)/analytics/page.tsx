import React from "react";
import { getAdminDashboardOverview } from "@repo/services";
import { requireDashboardUser } from "@/lib/admin-auth";
import { AnalyticsClient } from "@/components/charts/AnalyticsClient";

export const dynamic = "force-dynamic";

export default async function AdminAnalyticsPage() {
  await requireDashboardUser(["ADMIN", "ANALYST"]);
  const data = await getAdminDashboardOverview(30);

  return <AnalyticsClient initialData={data} />;
}
