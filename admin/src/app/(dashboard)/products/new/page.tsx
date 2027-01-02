import React from "react";
import { listAdminCategories, listAdminCollections } from "@repo/services";
import { requireDashboardUser } from "@/lib/admin-auth";
import { ProductEditor } from "@/components/products/ProductEditor";

export const dynamic = "force-dynamic";

export default async function NewProductPage() {
  await requireDashboardUser(["ADMIN", "CATALOG_MANAGER"]);
  const [categories, collections] = await Promise.all([
    listAdminCategories(),
    listAdminCollections(),
  ]);

  return (
    <ProductEditor
      categories={categories.map((c) => ({ id: c.id, name: c.name }))}
      collections={collections.map((c) => ({ id: c.id, name: c.name }))}
      storefrontUrl={process.env.STOREFRONT_URL || "http://localhost:3000"}
    />
  );
}
