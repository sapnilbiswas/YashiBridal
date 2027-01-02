import React from "react";
import {
  listAdminCategories,
  listAdminCollections,
  listAdminProducts,
} from "@repo/services";
import { requireDashboardUser } from "@/lib/admin-auth";
import { ProductsManager } from "@/components/products/ProductsManager";

export const dynamic = "force-dynamic";

export default async function AdminProductsPage() {
  await requireDashboardUser(["ADMIN", "CATALOG_MANAGER"]);

  const [productsRes, categories, collections] = await Promise.all([
    listAdminProducts({ page: 1, pageSize: 20 }),
    listAdminCategories(),
    listAdminCollections(),
  ]);

  return (
    <ProductsManager
      initialProducts={productsRes.items}
      total={productsRes.total}
      initialTotalPages={productsRes.totalPages}
      categories={categories.map((c) => ({ id: c.id, name: c.name }))}
      collections={collections.map((c) => ({ id: c.id, name: c.name }))}
      storefrontUrl={process.env.STOREFRONT_URL || "http://localhost:3000"}
    />
  );
}
