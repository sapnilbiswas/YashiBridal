import { NextRequest, NextResponse } from "next/server";
import { createCampaign, listCampaigns } from "@repo/services";
import { withAdminApiAuth } from "@/lib/admin-auth";

export async function GET(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CAMPAIGN_MANAGER", "ANALYST"], async () => {
    const sp = req.nextUrl.searchParams;
    const data = await listCampaigns(
      Number(sp.get("page") ?? 1),
      Number(sp.get("pageSize") ?? 20)
    );
    return NextResponse.json(data);
  });
}

export async function POST(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CAMPAIGN_MANAGER"], async (user) => {
    const body = await req.json();
    const item = await createCampaign(body, user);
    return NextResponse.json({ item }, { status: 201 });
  });
}
