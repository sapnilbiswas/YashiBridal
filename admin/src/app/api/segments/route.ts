import { NextRequest, NextResponse } from "next/server";
import {
  createSegment,
  evaluateSegmentPreviewCount,
  listSegmentsWithCounts,
} from "@repo/services";
import { withAdminApiAuth } from "@/lib/admin-auth";

export async function GET(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CAMPAIGN_MANAGER", "ANALYST"], async () => {
    const items = await listSegmentsWithCounts();
    return NextResponse.json({ items });
  });
}

export async function POST(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CAMPAIGN_MANAGER"], async (user) => {
    const body = (await req.json()) as { previewOnly?: boolean; rules?: unknown };
    if (body.previewOnly) {
      const counts = await evaluateSegmentPreviewCount(body.rules);
      return NextResponse.json(counts);
    }
    const item = await createSegment(body, user);
    return NextResponse.json({ item }, { status: 201 });
  });
}
