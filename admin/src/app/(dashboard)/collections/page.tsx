import React from "react";
import {
  listAdminCollections,
  listAdminProducts,
  listMediaLibrary,
} from "@repo/services";
import { requireDashboardUser } from "@/lib/admin-auth";
import { CollectionsManager } from "@/components/products/CollectionsManager";

export const dynamic = "force-dynamic";

export default async function AdminCollectionsPage() {
  await requireDashboardUser(["ADMIN", "CATALOG_MANAGER"]);
  const [items, productsRes, mediaRes] = await Promise.all([
    listAdminCollections(false),
    listAdminProducts({ status: "ALL", page: 1, pageSize: 100 }),
    listMediaLibrary({ page: 1, pageSize: 40, mediaType: "image" }),
  ]);

  return (
    <CollectionsManager
      initialItems={items}
      productOptions={productsRes.items.map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
      }))}
      mediaOptions={mediaRes.items.map((m) => ({
        id: m.id,
        secureUrl: m.secureUrl,
        altText: m.altText,
        format: m.format,
      }))}
    />
  );
}
