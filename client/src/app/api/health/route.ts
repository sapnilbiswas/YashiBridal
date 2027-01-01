import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@repo/database";

export const dynamic = "force-dynamic";

/**
 * Shallow health check by default so external monitors or Amplify probes never keep
 * Neon PostgreSQL compute awake (preventing 5-minute scale-to-zero).
 * Pass `?db=1` or `?deep=true` when an explicit PostgreSQL probe is required.
 */
export async function GET(req: NextRequest) {
  const deepCheck =
    req.nextUrl.searchParams.get("db") === "1" ||
    req.nextUrl.searchParams.get("deep") === "true";

  if (!deepCheck) {
    return NextResponse.json(
      {
        status: "ok",
        service: "client-storefront",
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
        service: "client-storefront",
        database: "connected",
        timestamp: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch {
    return NextResponse.json(
      { status: "error", service: "client-storefront", database: "unreachable" },
      { status: 503, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }
}
