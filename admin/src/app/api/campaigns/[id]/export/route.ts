import { NextRequest, NextResponse } from "next/server";
import { exportCampaignReportCsv } from "@repo/services";
import { withAdminApiAuth } from "@/lib/admin-auth";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CAMPAIGN_MANAGER", "ANALYST"], async () => {
    const { id } = await params;
    const csv = await exportCampaignReportCsv(id);
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="campaign-${id}-report.csv"`,
      },
    });
  });
}
