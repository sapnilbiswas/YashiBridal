import { NextRequest, NextResponse } from "next/server";
import {
  getHomepageSections,
  getStoreSettings,
  updateHomepageSections,
  updateStoreSettings,
} from "@repo/services";
import { withAdminApiAuth } from "@/lib/admin-auth";

export async function GET(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["SUPER_ADMIN", "CATALOG_MANAGER"], async () => {
    const [settings, sections] = await Promise.all([
      getStoreSettings(),
      getHomepageSections(),
    ]);
    return NextResponse.json({ settings, sections });
  });
}

export async function PATCH(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["SUPER_ADMIN", "CATALOG_MANAGER"], async (user) => {
    const body = (await req.json()) as {
      settings?: unknown;
      sections?: unknown;
    };
    const settings = body.settings
      ? await updateStoreSettings(body.settings, user)
      : await getStoreSettings();
    const sections = body.sections
      ? await updateHomepageSections(body.sections, user)
      : await getHomepageSections();
    return NextResponse.json({ settings, sections });
  });
}
