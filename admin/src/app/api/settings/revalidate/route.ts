import { NextRequest, NextResponse } from "next/server";
import { STOREFRONT_CACHE_TAGS } from "@repo/config";
import { triggerStorefrontRevalidation } from "@repo/integrations/revalidation";
import { recordAuditLog } from "@repo/services";
import { withAdminApiAuth } from "@/lib/admin-auth";

export async function POST(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["SUPER_ADMIN", "CATALOG_MANAGER"], async (user) => {
    const result = await triggerStorefrontRevalidation({
      tags: [
        STOREFRONT_CACHE_TAGS.SETTINGS,
        STOREFRONT_CACHE_TAGS.HOMEPAGE,
        STOREFRONT_CACHE_TAGS.CATEGORIES,
        STOREFRONT_CACHE_TAGS.COLLECTIONS,
        STOREFRONT_CACHE_TAGS.PRODUCTS,
      ],
      paths: ["/", "/products", "/categories", "/collections", "/about", "/contact", "/privacy"],
      reason: "manual_admin_cache_purge",
    });

    await recordAuditLog({
      actorUserId: user.id,
      actorEmail: user.email,
      action: "STOREFRONT_CACHE_PURGED",
      resourceType: "StoreSettings",
      resourceId: "default",
      metadata: {
        ok: result.ok,
        skipped: result.skipped ?? false,
      },
    });

    return NextResponse.json({
      revalidated: result.ok,
      skipped: result.skipped ?? false,
      timestamp: new Date().toISOString(),
    });
  });
}
