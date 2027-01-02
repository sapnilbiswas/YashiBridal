import { NextRequest, NextResponse } from "next/server";
import { createWhatsAppTemplateDraft, listTemplates } from "@repo/services";
import { withAdminApiAuth } from "@/lib/admin-auth";

export async function GET(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CAMPAIGN_MANAGER", "ANALYST"], async () => {
    const approvedOnly = req.nextUrl.searchParams.get("approved") === "true";
    const items = await listTemplates(approvedOnly);
    return NextResponse.json({ items });
  });
}

export async function POST(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CAMPAIGN_MANAGER"], async (user) => {
    const body = await req.json();
    const item = await createWhatsAppTemplateDraft(body, user);
    return NextResponse.json({ item }, { status: 201 });
  });
}
