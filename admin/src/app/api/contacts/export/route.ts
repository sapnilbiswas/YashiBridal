import { NextRequest, NextResponse } from "next/server";
import { exportContactsCsv } from "@repo/services";
import { withAdminApiAuth } from "@/lib/admin-auth";

export async function GET(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["SUPER_ADMIN", "ADMIN", "CAMPAIGN_MANAGER"], async (user) => {
    const query = Object.fromEntries(req.nextUrl.searchParams.entries());
    const csv = await exportContactsCsv(query, user);
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="contacts-export-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  });
}
