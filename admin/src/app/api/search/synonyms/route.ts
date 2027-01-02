import { NextRequest, NextResponse } from "next/server";
import {
  deleteSearchSynonymRule,
  listSearchSynonymRules,
  upsertSearchSynonymRule,
} from "@repo/services";
import { withAdminApiAuth } from "../../../../lib/admin-auth";

export async function GET(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["CATALOG_MANAGER", "ANALYST"], async () => {
    const items = await listSearchSynonymRules();
    return NextResponse.json({ items });
  });
}

export async function POST(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["CATALOG_MANAGER"], async (user) => {
    const body = await req.json();
    const item = await upsertSearchSynonymRule(body, user);
    return NextResponse.json({ item }, { status: 201 });
  });
}

export async function DELETE(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["CATALOG_MANAGER"], async (user) => {
    const id = req.nextUrl.searchParams.get("id")?.trim();
    if (!id) {
      return NextResponse.json(
        { error: { code: "BAD_REQUEST", message: "Synonym id is required" } },
        { status: 400 }
      );
    }
    await deleteSearchSynonymRule(id, user);
    return NextResponse.json({ ok: true });
  });
}
