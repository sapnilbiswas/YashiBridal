import { NextRequest, NextResponse } from "next/server";
import { createCollection, listAdminCollections } from "@repo/services";
import { withAdminApiAuth } from "@/lib/admin-auth";

export async function GET(req: NextRequest) {
  return withAdminApiAuth(req.headers, undefined, async () => {
    const includeArchived = req.nextUrl.searchParams.get("includeArchived") === "true";
    const items = await listAdminCollections(includeArchived);
    return NextResponse.json({ items });
  });
}

export async function POST(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CATALOG_MANAGER"], async (user) => {
    const body = await req.json();
    const item = await createCollection(body, user);
    return NextResponse.json({ item }, { status: 201 });
  });
}
