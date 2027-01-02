import { NextRequest, NextResponse } from "next/server";
import { getCampaignAnalytics } from "@repo/services";
import { prisma } from "@repo/database";
import { updateCampaignSchema } from "@repo/validators";
import { withAdminApiAuth } from "@/lib/admin-auth";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CAMPAIGN_MANAGER", "ANALYST"], async () => {
    const { id } = await params;
    const data = await getCampaignAnalytics(id);
    if (!data) {
      return NextResponse.json({ error: { code: "NOT_FOUND", message: "Campaign not found" } }, { status: 404 });
    }
    return NextResponse.json(data);
  });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CAMPAIGN_MANAGER"], async () => {
    const { id } = await params;
    const existing = await prisma.campaign.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: { code: "NOT_FOUND", message: "Campaign not found" } }, { status: 404 });
    }
    if (existing.status !== "DRAFT" && existing.status !== "SCHEDULED") {
      return NextResponse.json(
        { error: { code: "CONFLICT", message: "Only DRAFT or SCHEDULED campaigns can be edited" } },
        { status: 409 }
      );
    }
    const parsed = updateCampaignSchema.parse(await req.json());
    const updated = await prisma.campaign.update({
      where: { id },
      data: {
        ...(parsed.name ? { name: parsed.name } : {}),
        ...(parsed.description !== undefined ? { description: parsed.description } : {}),
      },
    });
    return NextResponse.json({ item: updated });
  });
}
