import { NextRequest, NextResponse } from "next/server";
import { sendAdminConversationReply } from "@repo/services";
import { withAdminApiAuth } from "@/lib/admin-auth";

export async function POST(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CAMPAIGN_MANAGER"], async () => {
    const body = await req.json();
    const result = await sendAdminConversationReply(body);
    return NextResponse.json(result, { status: 201 });
  });
}
