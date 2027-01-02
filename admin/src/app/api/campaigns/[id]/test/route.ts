import { NextRequest, NextResponse } from "next/server";
import { sendCampaignTestMessage } from "@repo/services";
import { withAdminApiAuth } from "@/lib/admin-auth";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CAMPAIGN_MANAGER"], async (user) => {
    const { id } = await params;
    const body = await req.json();
    const result = await sendCampaignTestMessage(id, body, user);
    return NextResponse.json(result);
  });
}
