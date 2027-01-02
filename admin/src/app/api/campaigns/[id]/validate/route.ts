import { NextRequest, NextResponse } from "next/server";
import { validateCampaignAudience } from "@repo/services";
import type { TemplateCategory } from "@repo/types";
import { withAdminApiAuth } from "@/lib/admin-auth";

export async function POST(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CAMPAIGN_MANAGER", "ANALYST"], async () => {
    const body = (await req.json()) as {
      audienceConfig: unknown;
      templateCategory?: TemplateCategory;
    };
    const result = await validateCampaignAudience(
      body.audienceConfig,
      body.templateCategory ?? "MARKETING"
    );
    return NextResponse.json(result);
  });
}
