import { NextRequest, NextResponse } from "next/server";
import { cancelCampaign } from "@repo/services";
import { withAdminApiAuth } from "@/lib/admin-auth";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CAMPAIGN_MANAGER"], async (user) => {
    const { id } = await params;
    const item = await cancelCampaign(id, user);
    return NextResponse.json({ item });
  });
}
