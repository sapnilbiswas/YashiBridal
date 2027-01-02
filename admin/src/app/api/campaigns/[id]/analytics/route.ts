import { NextRequest, NextResponse } from "next/server";
import { getCampaignAnalytics } from "@repo/services";
import { withAdminApiAuth } from "@/lib/admin-auth";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CAMPAIGN_MANAGER", "ANALYST"], async () => {
    const { id } = await params;
    const data = await getCampaignAnalytics(id);
    if (!data) {
      return NextResponse.json({ error: { code: "NOT_FOUND", message: "Not found" } }, { status: 404 });
    }
    return NextResponse.json(data);
  });
}
