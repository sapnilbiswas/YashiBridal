import { NextRequest, NextResponse } from "next/server";
import {
  discoverProducts,
  searchCatalogueAutocompleteEnhanced,
} from "@/lib/storefront";

export async function GET(req: NextRequest) {
  try {
    const mode = req.nextUrl.searchParams.get("mode") ?? "autocomplete";
    const q = req.nextUrl.searchParams.get("q") ?? req.nextUrl.searchParams.get("search") ?? "";

    if (mode === "discover") {
      const query: Record<string, unknown> = {};
      for (const key of Array.from(req.nextUrl.searchParams.keys())) {
        if (key === "mode") continue;
        const allValues = req.nextUrl.searchParams.getAll(key);
        query[key] = allValues.length > 1 ? allValues : allValues[0];
      }
      const discovery = await discoverProducts(query);
      return NextResponse.json(discovery, {
        headers: {
          "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
        },
      });
    }

    const results = await searchCatalogueAutocompleteEnhanced(q);
    return NextResponse.json(results, {
      headers: {
        "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: {
          code: "SEARCH_FAILED",
          message: err instanceof Error ? err.message : "Failed to search catalogue",
        },
      },
      { status: 400 }
    );
  }
}
