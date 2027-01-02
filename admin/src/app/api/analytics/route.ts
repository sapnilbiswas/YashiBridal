import { NextRequest, NextResponse } from "next/server";
import { getAdminDashboardOverview } from "@repo/services";
import { withAdminApiAuth } from "@/lib/admin-auth";

export async function GET(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["ADMIN", "ANALYST", "CATALOG_MANAGER", "CAMPAIGN_MANAGER"], async () => {
    const days = Math.min(365, Math.max(1, Number(req.nextUrl.searchParams.get("days") ?? 30)));
    const data = await getAdminDashboardOverview(days);
    return NextResponse.json(data);
  });
}
