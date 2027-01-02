import React from "react";
import { prisma } from "@repo/database";
import {
  BRIDAL_EMBELLISHMENT_LEVELS,
  BRIDAL_EMBROIDERY_TECHNIQUES,
  BRIDAL_FABRICS,
  BRIDAL_MOTIFS,
  BRIDAL_OCCASIONS,
  BRIDAL_STYLES,
} from "@repo/utils";
import { requireDashboardUser } from "@/lib/admin-auth";
import { AttributesExplorer } from "@/components/products/AttributesExplorer";

export const dynamic = "force-dynamic";

export default async function ProductAttributesPage() {
  await requireDashboardUser(["ADMIN", "CATALOG_MANAGER", "ANALYST"]);

  const products = await prisma.product.findMany({
    where: { isArchived: false },
    select: {
      id: true,
      fabrics: true,
      embroideryTechniques: true,
      occasions: true,
      styles: true,
      motifs: true,
      embellishmentLevel: true,
    },
  });

  const countOccurrences = (
    vocabulary: readonly string[],
    extractor: (p: (typeof products)[number]) => string[]
  ) => {
    const map = new Map<string, number>();
    for (const v of vocabulary) map.set(v, 0);
    for (const p of products) {
      for (const val of extractor(p)) {
        map.set(val, (map.get(val) ?? 0) + 1);
      }
    }
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  };

  return (
    <AttributesExplorer
      totalProducts={products.length}
      groups={[
        {
          title: "Fabrics & Textiles",
          key: "fabrics",
          items: countOccurrences(BRIDAL_FABRICS, (p) => p.fabrics),
        },
        {
          title: "Embroidery & Craftsmanship",
          key: "crafts",
          items: countOccurrences(BRIDAL_EMBROIDERY_TECHNIQUES, (p) => p.embroideryTechniques),
        },
        {
          title: "Bridal Occasions",
          key: "occasions",
          items: countOccurrences(BRIDAL_OCCASIONS, (p) => p.occasions),
        },
        {
          title: "Styles & Heritage",
          key: "styles",
          items: countOccurrences(BRIDAL_STYLES, (p) => p.styles),
        },
        {
          title: "Motifs & Patterns",
          key: "motifs",
          items: countOccurrences(BRIDAL_MOTIFS, (p) => p.motifs),
        },
        {
          title: "Embellishment Density",
          key: "embellishment",
          items: countOccurrences(BRIDAL_EMBELLISHMENT_LEVELS, (p) =>
            p.embellishmentLevel ? [p.embellishmentLevel] : []
          ),
        },
      ]}
    />
  );
}
