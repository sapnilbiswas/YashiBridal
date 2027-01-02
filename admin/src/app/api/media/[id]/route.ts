import { NextRequest, NextResponse } from "next/server";
import { deleteMediaAsset, updateMediaAsset } from "@repo/services";
import { withAdminApiAuth } from "@/lib/admin-auth";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CATALOG_MANAGER"], async (user) => {
    const { id } = await params;
    const body = (await req.json()) as { altText?: string; productId?: string | null };
    const item = await updateMediaAsset(id, body, user);
    return NextResponse.json({ item });
  });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CATALOG_MANAGER"], async (user) => {
    const { id } = await params;
    const res = await deleteMediaAsset(id, user);
    return NextResponse.json(res);
  });
}
