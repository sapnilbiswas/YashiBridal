import { NextResponse } from "next/server";
import { getCachedCollections } from "@/lib/storefront";

export async function GET() {
  const collections = await getCachedCollections(false);
  return NextResponse.json(
    { items: collections },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } }
  );
}
