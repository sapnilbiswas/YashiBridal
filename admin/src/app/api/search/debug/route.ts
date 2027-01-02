import { NextRequest, NextResponse } from "next/server";
import { debugSearchRelevance } from "@repo/services";
import { withAdminApiAuth } from "../../../../lib/admin-auth";

export async function GET(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["CATALOG_MANAGER", "ANALYST"], async () => {
    const q = req.nextUrl.searchParams.get("q") ?? "";
    const result = await debugSearchRelevance(q);
    return NextResponse.json(result);
  });
}
