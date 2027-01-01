import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@repo/database";

export const dynamic = "force-dynamic";

/**
 * Shallow health check by default so external monitors never keep Neon Postgres awake.
 * Pass `?db=1` or `?deep=true` to force an explicit `SELECT 1` database check.
 */
export async function GET(req: NextRequest) {
  const deepCheck =
    req.nextUrl.searchParams.get("db") === "1" ||
    req.nextUrl.searchParams.get("deep") === "true";

  if (!deepCheck) {
    return NextResponse.json(
      {
        status: "ok",
        service: "admin-platform",
        database: "skipped_for_scale_to_zero",
        timestamp: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }

  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json(
      {
        status: "ok",
        service: "admin-platform",
        database: "connected",
        timestamp: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch {
    return NextResponse.json(
      { status: "error", service: "admin-platform", database: "unreachable" },
      { status: 503, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }
}
