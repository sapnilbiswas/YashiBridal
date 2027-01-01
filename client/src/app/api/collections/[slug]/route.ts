import { NextResponse } from "next/server";
import { discoverProducts, getPublicCollectionBySlug } from "@/lib/storefront";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const collection = await getPublicCollectionBySlug(slug);
  if (!collection) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "Collection not found" } },
      { status: 404 }
    );
  }
  const products = await discoverProducts({ collection: slug });
  return NextResponse.json(
    { collection, ...products },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } }
  );
}
