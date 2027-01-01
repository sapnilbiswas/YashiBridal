import { NextResponse } from "next/server";
import { discoverProducts, getPublicCategoryBySlug } from "@/lib/storefront";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const category = await getPublicCategoryBySlug(slug);
  if (!category) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "Category not found" } },
      { status: 404 }
    );
  }
  const products = await discoverProducts({ category: slug });
  return NextResponse.json(
    { category, ...products },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } }
  );
}
