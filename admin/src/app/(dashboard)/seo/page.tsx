import React from "react";
import { prisma } from "@repo/database";
import { requireDashboardUser } from "@/lib/admin-auth";
import { SeoManager } from "@/components/search/SeoManager";

export const dynamic = "force-dynamic";

export default async function AdminSeoPage() {
  await requireDashboardUser(["CATALOG_MANAGER", "ANALYST"]);

  const [products, categories, collections] = await Promise.all([
    prisma.product.findMany({
      where: { isArchived: false },
      orderBy: { updatedAt: "desc" },
      take: 200,
      select: {
        id: true,
        name: true,
        slug: true,
        shortDescription: true,
        seoTitle: true,
        seoDescription: true,
        isActive: true,
        images: { take: 1, orderBy: { displayOrder: "asc" }, select: { secureUrl: true } },
      },
    }),
    prisma.category.findMany({
      where: { isArchived: false },
      orderBy: { displayOrder: "asc" },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        seoTitle: true,
        seoDescription: true,
        isActive: true,
      },
    }),
    prisma.collection.findMany({
      where: { isArchived: false },
      orderBy: { displayOrder: "asc" },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        seoTitle: true,
        seoDescription: true,
        isActive: true,
      },
    }),
  ]);

  return (
    <SeoManager
      initialProducts={products.map((p) => ({
        id: p.id,
        kind: "product",
        name: p.name,
        slug: p.slug,
        fallbackDescription: p.shortDescription,
        seoTitle: p.seoTitle ?? "",
        seoDescription: p.seoDescription ?? "",
        imageUrl: p.images[0]?.secureUrl ?? null,
      }))}
      initialCategories={categories.map((c) => ({
        id: c.id,
        kind: "category",
        name: c.name,
        slug: c.slug,
        fallbackDescription: c.description,
        seoTitle: c.seoTitle ?? "",
        seoDescription: c.seoDescription ?? "",
        imageUrl: null,
      }))}
      initialCollections={collections.map((col) => ({
        id: col.id,
        kind: "collection",
        name: col.name,
        slug: col.slug,
        fallbackDescription: col.description,
        seoTitle: col.seoTitle ?? "",
        seoDescription: col.seoDescription ?? "",
        imageUrl: null,
      }))}
      storefrontUrl={process.env.STOREFRONT_URL || "http://localhost:3000"}
    />
  );
}
