import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@repo/database";
import { withAdminApiAuth } from "@/lib/admin-auth";

export async function GET(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["CATALOG_MANAGER", "ANALYST"], async () => {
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

    return NextResponse.json({ products, categories, collections });
  });
}
