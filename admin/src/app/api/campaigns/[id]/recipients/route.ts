import { NextRequest, NextResponse } from "next/server";
import { listCampaignRecipients } from "@repo/services";
import type { RecipientStatus } from "@repo/database";
import { withAdminApiAuth } from "@/lib/admin-auth";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CAMPAIGN_MANAGER", "ANALYST"], async () => {
    const { id } = await params;
    const sp = req.nextUrl.searchParams;
    const data = await listCampaignRecipients({
      campaignId: id,
      status: (sp.get("status") as RecipientStatus) || undefined,
      search: sp.get("search") || undefined,
      page: Number(sp.get("page") ?? 1),
      pageSize: Number(sp.get("pageSize") ?? 25),
    });
    return NextResponse.json(data);
  });
}
