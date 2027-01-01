import { NextRequest, NextResponse } from "next/server";
import { discoverProducts } from "@/lib/storefront";

export async function GET(req: NextRequest) {
  try {
    const query: Record<string, unknown> = {};
    for (const key of Array.from(req.nextUrl.searchParams.keys())) {
      const allValues = req.nextUrl.searchParams.getAll(key);
      query[key] = allValues.length > 1 ? allValues : allValues[0];
    }
    const data = await discoverProducts(query);
    return NextResponse.json(data, {
      headers: { "Cache-Control": "public, s-maxage=180, stale-while-revalidate=600" },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_QUERY",
          message: err instanceof Error ? err.message : "Failed to fetch products",
        },
      },
      { status: 400 }
    );
  }
}
