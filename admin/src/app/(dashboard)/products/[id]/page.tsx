import React from "react";
import { notFound } from "next/navigation";
import {
  getAdminProductById,
  listAdminCategories,
  listAdminCollections,
} from "@repo/services";
import { requireDashboardUser } from "@/lib/admin-auth";
import { ProductEditor } from "@/components/products/ProductEditor";

export const dynamic = "force-dynamic";

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireDashboardUser(["ADMIN", "CATALOG_MANAGER"]);
  const { id } = await params;

  const [item, categories, collections] = await Promise.all([
    getAdminProductById(id),
    listAdminCategories(),
    listAdminCollections(),
  ]);

  if (!item) notFound();

  return (
    <ProductEditor
      initialProduct={{
        id: item.id,
        name: item.name,
        slug: item.slug,
        shortDescription: item.shortDescription,
        fullDescription: item.fullDescription,
        basePricePaise: item.basePricePaise,
        originalPricePaise: item.originalPricePaise,
        categoryId: item.categoryId,
        collectionIds: item.collections.map((c) => c.collectionId),
        attributes: (item.attributes ?? {}) as Record<string, string>,
        isActive: item.isActive,
        isFeatured: item.isFeatured,
        isNewArrival: item.isNewArrival,
        primaryColorFamily: item.primaryColorFamily,
        primaryShade: item.primaryShade,
        primaryColorHex: item.primaryColorHex,
        secondaryShade: item.secondaryShade,
        secondaryColorHex: item.secondaryColorHex,
        metallicAccent: item.metallicAccent,
        isDualTone: item.isDualTone,
        isMulticolour: item.isMulticolour,
        paletteTone: item.paletteTone,
        fabrics: item.fabrics,
        embroideryTechniques: item.embroideryTechniques,
        occasions: item.occasions,
        styles: item.styles,
        motifs: item.motifs,
        embellishmentLevel: item.embellishmentLevel,
        silhouette: item.silhouette,
        neckline: item.neckline,
        sleeveStyle: item.sleeveStyle,
        borderStyle: item.borderStyle,
        customizationAvailable: item.customizationAvailable,
        seoTitle: item.seoTitle,
        seoDescription: item.seoDescription,
        modelUrl: item.model3d?.modelUrl ?? "",
        variants: item.variants.map((v) => ({
          name: v.name,
          sku: v.sku ?? "",
          attributes: (v.attributes ?? {}) as Record<string, string>,
          priceOverridePaise: v.priceOverridePaise,
          isActive: v.isActive,
        })),
        images: item.images.map((img) => ({
          cloudinaryPublicId: img.cloudinaryPublicId,
          secureUrl: img.secureUrl,
          width: img.width,
          height: img.height,
          format: img.format,
          fileSizeBytes: img.fileSizeBytes,
          altText: img.altText,
          displayOrder: img.displayOrder,
          isPrimary: img.isPrimary,
        })),
      }}
      categories={categories.map((c) => ({ id: c.id, name: c.name }))}
      collections={collections.map((c) => ({ id: c.id, name: c.name }))}
      storefrontUrl={process.env.STOREFRONT_URL || "http://localhost:3000"}
    />
  );
}
