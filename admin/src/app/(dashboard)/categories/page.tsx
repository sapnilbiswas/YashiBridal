import React from "react";
import { listAdminCategories, listMediaLibrary } from "@repo/services";
import { requireDashboardUser } from "@/lib/admin-auth";
import { CategoriesManager } from "@/components/products/CategoriesManager";

export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage() {
  await requireDashboardUser(["ADMIN", "CATALOG_MANAGER"]);
  const [items, mediaRes] = await Promise.all([
    listAdminCategories(false),
    listMediaLibrary({ page: 1, pageSize: 40, mediaType: "image" }),
  ]);
  return (
    <CategoriesManager
      initialItems={items}
      mediaOptions={mediaRes.items.map((m) => ({
        id: m.id,
        secureUrl: m.secureUrl,
        altText: m.altText,
        format: m.format,
      }))}
    />
  );
}
