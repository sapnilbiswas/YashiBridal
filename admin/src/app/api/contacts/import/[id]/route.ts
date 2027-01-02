import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@repo/database";
import { withAdminApiAuth } from "@/lib/admin-auth";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CAMPAIGN_MANAGER", "ANALYST"], async () => {
    const { id } = await params;
    const item = await prisma.contactImport.findUnique({ where: { id } });
    if (!item) {
      return NextResponse.json({ error: { code: "NOT_FOUND", message: "Import not found" } }, { status: 404 });
    }

    if (req.nextUrl.searchParams.get("download") === "errors" && item.errorReportCsv) {
      return new NextResponse(item.errorReportCsv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="import-errors-${id}.csv"`,
        },
      });
    }

    return NextResponse.json({ item });
  });
}
