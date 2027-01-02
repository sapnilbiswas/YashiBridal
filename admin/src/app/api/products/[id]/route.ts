import { NextRequest, NextResponse } from "next/server";
import { archiveProduct, getAdminProductById, updateProduct } from "@repo/services";
import { withAdminApiAuth } from "@/lib/admin-auth";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withAdminApiAuth(req.headers, undefined, async () => {
    const { id } = await params;
    const item = await getAdminProductById(id);
    if (!item) {
      return NextResponse.json({ error: { code: "NOT_FOUND", message: "Not found" } }, { status: 404 });
    }
    return NextResponse.json({ item });
  });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CATALOG_MANAGER"], async (user) => {
    const { id } = await params;
    const body = await req.json();
    const item = await updateProduct(id, body, user);
    return NextResponse.json({ item });
  });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CATALOG_MANAGER"], async (user) => {
    const { id } = await params;
    const item = await archiveProduct(id, user);
    return NextResponse.json({ item });
  });
}
