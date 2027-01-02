import { NextRequest, NextResponse } from "next/server";
import { syncWhatsAppTemplates } from "@repo/services";
import { withAdminApiAuth } from "@/lib/admin-auth";

export async function POST(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CAMPAIGN_MANAGER"], async (user) => {
    const result = await syncWhatsAppTemplates(user);
    return NextResponse.json(result);
  });
}
