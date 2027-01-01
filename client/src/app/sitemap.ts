import type { MetadataRoute } from "next";
import { prisma } from "@repo/database";
import { withBuildFallback } from "@/lib/storefront";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  const [products, categories, collections] = await Promise.all([
    withBuildFallback(
      () =>
        prisma.product.findMany({
          where: { isActive: true, isArchived: false },
          select: { slug: true, updatedAt: true },
        }),
      []
    ),
    withBuildFallback(
      () =>
        prisma.category.findMany({
          where: { isActive: true, isArchived: false },
          select: { slug: true, updatedAt: true },
        }),
      []
    ),
    withBuildFallback(
      () =>
        prisma.collection.findMany({
          where: { isActive: true, isArchived: false },
          select: { slug: true, updatedAt: true },
        }),
      []
    ),
  ]);

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: baseUrl, changeFrequency: "daily", priority: 1 },
    { url: `${baseUrl}/products`, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/categories`, changeFrequency: "weekly", priority: 0.85 },
    { url: `${baseUrl}/collections`, changeFrequency: "weekly", priority: 0.85 },
    { url: `${baseUrl}/about`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${baseUrl}/contact`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/privacy`, changeFrequency: "monthly", priority: 0.3 },
  ];

  return [
    ...staticRoutes,
    ...categories.map((c) => ({
      url: `${baseUrl}/categories/${c.slug}`,
      lastModified: c.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...collections.map((c) => ({
      url: `${baseUrl}/collections/${c.slug}`,
      lastModified: c.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...products.map((p) => ({
      url: `${baseUrl}/products/${p.slug}`,
      lastModified: p.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.85,
    })),
  ];
}
