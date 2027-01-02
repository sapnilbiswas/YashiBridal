import { NextRequest, NextResponse } from "next/server";
import { listMediaLibrary, registerUploadedMedia } from "@repo/services";
import { withAdminApiAuth } from "@/lib/admin-auth";

export async function GET(req: NextRequest) {
  return withAdminApiAuth(req.headers, undefined, async () => {
    const sp = req.nextUrl.searchParams;
    const rawMediaType = sp.get("mediaType");
    const mediaType =
      rawMediaType === "image" || rawMediaType === "video" ? rawMediaType : "all";
    const data = await listMediaLibrary({
      page: Number(sp.get("page") ?? 1),
      pageSize: Number(sp.get("pageSize") ?? 48),
      unassignedOnly: sp.get("unassigned") === "true",
      search: sp.get("search") ?? undefined,
      mediaType,
    });
    return NextResponse.json(data);
  });
}

export async function POST(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CATALOG_MANAGER"], async (user) => {
    const body = await req.json();
    const item = await registerUploadedMedia(body, user);
    return NextResponse.json({ item }, { status: 201 });
  });
}
