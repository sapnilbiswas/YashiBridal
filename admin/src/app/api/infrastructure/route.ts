import { NextRequest, NextResponse } from "next/server";
import {
  getInfrastructureUsageOverview,
  updateCostProtectionConfig,
} from "@repo/services";
import { withAdminApiAuth } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["SUPER_ADMIN"], async () => {
    const overview = await getInfrastructureUsageOverview();
    return NextResponse.json(overview);
  });
}

export async function PATCH(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["SUPER_ADMIN"], async (user) => {
    const body = (await req.json()) as unknown;
    const config = await updateCostProtectionConfig(body, user);
    return NextResponse.json({ config });
  });
}
