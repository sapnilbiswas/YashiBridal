import { NextResponse } from "next/server";
import { getCachedCategories } from "@/lib/storefront";

export async function GET() {
  const categories = await getCachedCategories();
  return NextResponse.json(
    { items: categories },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } }
  );
}
