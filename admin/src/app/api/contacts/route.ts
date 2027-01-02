import { NextRequest, NextResponse } from "next/server";
import { bulkTagContacts, createContact, listContacts } from "@repo/services";
import { withAdminApiAuth } from "@/lib/admin-auth";

export async function GET(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CAMPAIGN_MANAGER", "ANALYST"], async () => {
    const sp = req.nextUrl.searchParams;
    const query = Object.fromEntries(sp.entries());
    const data = await listContacts(query);
    return NextResponse.json(data);
  });
}

export async function POST(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CAMPAIGN_MANAGER"], async (user) => {
    const body = await req.json();
    const item = await createContact(body, user);
    return NextResponse.json({ item }, { status: 201 });
  });
}

export async function PATCH(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CAMPAIGN_MANAGER"], async (user) => {
    const body = (await req.json()) as { contactIds: string[]; tagName: string };
    const result = await bulkTagContacts(body.contactIds ?? [], body.tagName ?? "", user);
    return NextResponse.json(result);
  });
}
