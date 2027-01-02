import { NextRequest, NextResponse } from "next/server";
import { archiveCollection, updateCollection } from "@repo/services";
import { withAdminApiAuth } from "@/lib/admin-auth";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CATALOG_MANAGER"], async (user) => {
    const { id } = await params;
    const body = await req.json();
    const item = await updateCollection(id, body, user);
    return NextResponse.json({ item });
  });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CATALOG_MANAGER"], async (user) => {
    const { id } = await params;
    const item = await archiveCollection(id, user);
    return NextResponse.json({ item });
  });
}
