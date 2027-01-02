import { NextRequest, NextResponse } from "next/server";
import { createProduct, listAdminProducts } from "@repo/services";
import { withAdminApiAuth } from "@/lib/admin-auth";

export async function GET(req: NextRequest) {
  return withAdminApiAuth(req.headers, undefined, async () => {
    const sp = req.nextUrl.searchParams;
    const data = await listAdminProducts({
      search: sp.get("search") ?? undefined,
      categoryId: sp.get("categoryId") ?? undefined,
      collectionId: sp.get("collectionId") ?? undefined,
      sort: (sp.get("sort") as "updated_desc" | "price_asc" | "price_desc" | "name_asc") ?? undefined,
      status: (sp.get("status") as "ALL" | "ACTIVE" | "INACTIVE" | "ARCHIVED") ?? "ALL",
      page: Number(sp.get("page") ?? 1),
      pageSize: Number(sp.get("pageSize") ?? 20),
    });
    return NextResponse.json(data);
  });
}

export async function POST(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CATALOG_MANAGER"], async (user) => {
    const body = await req.json();
    const product = await createProduct(body, user);
    return NextResponse.json({ item: product }, { status: 201 });
  });
}
