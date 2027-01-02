import { NextRequest, NextResponse } from "next/server";
import {
  getAdminSearchOverview,
  listSearchColorDefinitions,
  listSearchSynonymRules,
} from "@repo/services";
import { withAdminApiAuth } from "../../../../lib/admin-auth";

export async function GET(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["CATALOG_MANAGER", "ANALYST"], async () => {
    const [overview, colors, synonyms] = await Promise.all([
      getAdminSearchOverview(),
      listSearchColorDefinitions(),
      listSearchSynonymRules(),
    ]);
    return NextResponse.json({ overview, colors, synonyms });
  });
}
