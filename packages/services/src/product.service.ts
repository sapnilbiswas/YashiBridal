import { prisma, Prisma } from "@repo/database";
import { STOREFRONT_CACHE_TAGS } from "@repo/config";
import { resolveColorDefinition } from "@repo/utils";
import { triggerStorefrontRevalidation } from "@repo/integrations/revalidation";
import {
  createProductSchema,
  updateProductSchema,
} from "@repo/validators";
import { recordAuditLog } from "./audit.service";
import {
  discoverProducts,
  searchCatalogueAutocompleteEnhanced,
} from "./search.service";
import { syncProductToSearchIndex } from "./search-sync.service";

const publicProductInclude = {
  category: { select: { id: true, name: true, slug: true } },
  images: { orderBy: { displayOrder: "asc" as const } },
  variants: {
    where: { isActive: true },
    orderBy: { displayOrder: "asc" as const },
  },
  model3d: true,
  collections: {
    include: { collection: { select: { id: true, name: true, slug: true } } },
  },
} satisfies Prisma.ProductInclude;

export async function listPublicProducts(rawQuery: Record<string, unknown>) {
  return discoverProducts(rawQuery);
}

export async function searchCatalogueAutocomplete(rawQuery: string) {
  return searchCatalogueAutocompleteEnhanced(rawQuery);
}

export async function getPublicProductBySlug(slug: string) {
  const product = await prisma.product.findFirst({
    where: {
      slug,
      isActive: true,
      isArchived: false,
      category: { isActive: true, isArchived: false },
    },
    include: publicProductInclude,
  });

  if (!product) return null;

  const sameCategoryRelated = await prisma.product.findMany({
    where: {
      id: { not: product.id },
      categoryId: product.categoryId,
      isActive: true,
      isArchived: false,
    },
    take: 6,
    orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
    include: publicProductInclude,
  });

  const related = [...sameCategoryRelated];
  if (related.length < 6) {
    const excludeIds = [product.id, ...related.map((p) => p.id)];
    const complementary = await prisma.product.findMany({
      where: {
        id: { notIn: excludeIds },
        isActive: true,
        isArchived: false,
        category: { isActive: true, isArchived: false },
      },
      take: 6 - related.length,
      orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
      include: publicProductInclude,
    });
    related.push(...complementary);
  }

  return { product, related };
}

export async function listPublicFilterFacets() {
  const discovery = await discoverProducts({ page: 1, pageSize: 1 });
  return {
    colors: discovery.facets.shades.map((s) => s.shadeName),
    fabrics: discovery.facets.fabrics.map((f) => f.value),
    crafts: discovery.facets.embroidery.map((c) => c.value),
    minPricePaise: discovery.facets.minPricePaise,
    maxPricePaise: discovery.facets.maxPricePaise,
    discoveryFacets: discovery.facets,
  };
}

export async function listAdminProducts(params: {
  search?: string;
  categoryId?: string;
  collectionId?: string;
  sort?: "updated_desc" | "price_asc" | "price_desc" | "name_asc";
  status?: "ALL" | "ACTIVE" | "INACTIVE" | "ARCHIVED";
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 20));

  const where: Prisma.ProductWhereInput = {};
  if (params.search) {
    where.OR = [
      { name: { contains: params.search, mode: "insensitive" } },
      { slug: { contains: params.search, mode: "insensitive" } },
    ];
  }
  if (params.categoryId) where.categoryId = params.categoryId;
  if (params.collectionId) {
    where.collections = { some: { collectionId: params.collectionId } };
  }

  if (params.status === "ACTIVE") {
    where.isActive = true;
    where.isArchived = false;
  } else if (params.status === "INACTIVE") {
    where.isActive = false;
    where.isArchived = false;
  } else if (params.status === "ARCHIVED") {
    where.isArchived = true;
  } else {
    where.isArchived = false;
  }

  const orderBy: Prisma.ProductOrderByWithRelationInput =
    params.sort === "price_asc"
      ? { basePricePaise: "asc" }
      : params.sort === "price_desc"
      ? { basePricePaise: "desc" }
      : params.sort === "name_asc"
      ? { name: "asc" }
      : { updatedAt: "desc" };

  const [items, total] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        category: { select: { id: true, name: true } },
        collections: {
          include: { collection: { select: { id: true, name: true } } },
        },
        images: { orderBy: { displayOrder: "asc" }, take: 1 },
        _count: { select: { variants: true } },
      },
    }),
    prisma.product.count({ where }),
  ]);

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getAdminProductById(id: string) {
  return prisma.product.findUnique({
    where: { id },
    include: {
      ...publicProductInclude,
      variants: {
        orderBy: { displayOrder: "asc" },
      },
    },
  });
}

export async function createProduct(
  rawInput: unknown,
  actor: { id: string; email: string }
) {
  const data = createProductSchema.parse(rawInput);
  const resolvedColor = resolveColorDefinition(
    data.primaryShade || data.attributes?.Color
  );
  const primaryShade = data.primaryShade ?? data.attributes?.Color ?? resolvedColor.shadeName;
  const primaryColorFamily = data.primaryColorFamily ?? resolvedColor.colorFamily;
  const primaryColorHex = data.primaryColorHex ?? resolvedColor.hexPrimary;
  const fabrics =
    data.fabrics.length > 0
      ? data.fabrics
      : data.attributes?.Fabric
        ? data.attributes.Fabric.split(/[,/&]/).map((s) => s.trim()).filter(Boolean)
        : [];
  const embroideryTechniques =
    data.embroideryTechniques.length > 0
      ? data.embroideryTechniques
      : data.attributes?.Craft
        ? data.attributes.Craft.split(/[,/&]/).map((s) => s.trim()).filter(Boolean)
        : [];

  const product = await prisma.product.create({
    data: {
      name: data.name,
      slug: data.slug,
      shortDescription: data.shortDescription,
      fullDescription: data.fullDescription,
      basePricePaise: data.basePricePaise,
      originalPricePaise: data.originalPricePaise ?? null,
      categoryId: data.categoryId,
      attributes: data.attributes as Prisma.InputJsonValue,
      specifications: data.specifications as Prisma.InputJsonValue,
      isActive: data.isActive,
      isFeatured: data.isFeatured,
      isNewArrival: data.isNewArrival,
      primaryColorFamily,
      primaryShade,
      primaryColorHex,
      secondaryShade: data.secondaryShade ?? null,
      secondaryColorHex: data.secondaryColorHex ?? resolvedColor.hexSecondary ?? null,
      metallicAccent: data.metallicAccent ?? null,
      isDualTone: data.isDualTone || resolvedColor.isDualTone,
      isMulticolour: data.isMulticolour || resolvedColor.isMulticolour,
      paletteTone: data.paletteTone ?? resolvedColor.paletteTone,
      fabrics,
      embroideryTechniques,
      occasions: data.occasions,
      styles: data.styles,
      motifs: data.motifs,
      embellishmentLevel: data.embellishmentLevel ?? null,
      silhouette: data.silhouette ?? null,
      neckline: data.neckline ?? null,
      sleeveStyle: data.sleeveStyle ?? null,
      borderStyle: data.borderStyle ?? null,
      customizationAvailable: data.customizationAvailable,
      seoTitle: data.seoTitle ?? null,
      seoDescription: data.seoDescription ?? null,
      collections: {
        create: data.collectionIds.map((cid, idx) => ({
          collectionId: cid,
          displayOrder: idx,
        })),
      },
      variants: {
        create: data.variants.map((v, idx) => ({
          sku: v.sku || null,
          name: v.name,
          attributes: v.attributes as Prisma.InputJsonValue,
          priceOverridePaise: v.priceOverridePaise ?? null,
          isActive: v.isActive,
          displayOrder: v.displayOrder ?? idx,
        })),
      },
      images: {
        create: data.images.map((img, idx) => ({
          cloudinaryPublicId: img.cloudinaryPublicId,
          secureUrl: img.secureUrl,
          width: img.width,
          height: img.height,
          format: img.format,
          fileSizeBytes: img.fileSizeBytes,
          altText: img.altText,
          displayOrder: img.displayOrder ?? idx,
          isPrimary: idx === 0 ? true : img.isPrimary,
        })),
      },
      ...(data.model3d
        ? {
            model3d: {
              create: {
                modelUrl: data.model3d.modelUrl,
                format: data.model3d.format,
                posterImageUrl: data.model3d.posterImageUrl ?? null,
                fileSizeBytes: data.model3d.fileSizeBytes ?? null,
                altDescription: data.model3d.altDescription,
              },
            },
          }
        : {}),
    },
    include: publicProductInclude,
  });

  await Promise.all([
    recordAuditLog({
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: "PRODUCT_CREATED",
      resourceType: "Product",
      resourceId: product.id,
      metadata: { name: product.name, slug: product.slug },
    }),
    syncProductToSearchIndex(
      product.id,
      product.isActive ? "UPSERT" : "DELETE"
    ),
    triggerStorefrontRevalidation({
      tags: [STOREFRONT_CACHE_TAGS.PRODUCTS, STOREFRONT_CACHE_TAGS.HOMEPAGE],
      paths: ["/", "/products", `/products/${product.slug}`],
      reason: "product_created",
    }),
  ]);

  return product;
}

export async function updateProduct(
  id: string,
  rawInput: unknown,
  actor: { id: string; email: string }
) {
  const data = updateProductSchema.parse(rawInput);

  const product = await prisma.$transaction(async (tx) => {
    if (data.collectionIds !== undefined) {
      await tx.productCollection.deleteMany({ where: { productId: id } });
      if (data.collectionIds.length > 0) {
        await tx.productCollection.createMany({
          data: data.collectionIds.map((cid, idx) => ({
            productId: id,
            collectionId: cid,
            displayOrder: idx,
          })),
        });
      }
    }

    if (data.variants !== undefined) {
      await tx.variant.deleteMany({ where: { productId: id } });
      await tx.variant.createMany({
        data: data.variants.map((v, idx) => ({
          productId: id,
          sku: v.sku || null,
          name: v.name,
          attributes: v.attributes as Prisma.InputJsonValue,
          priceOverridePaise: v.priceOverridePaise ?? null,
          isActive: v.isActive,
          displayOrder: v.displayOrder ?? idx,
        })),
      });
    }

    if (data.images !== undefined) {
      await tx.productImage.updateMany({
        where: { productId: id },
        data: { productId: null },
      });
      for (let idx = 0; idx < data.images.length; idx++) {
        const img = data.images[idx]!;
        await tx.productImage.upsert({
          where: { cloudinaryPublicId: img.cloudinaryPublicId },
          update: {
            productId: id,
            altText: img.altText,
            displayOrder: img.displayOrder ?? idx,
            isPrimary: img.isPrimary ?? idx === 0,
          },
          create: {
            productId: id,
            cloudinaryPublicId: img.cloudinaryPublicId,
            secureUrl: img.secureUrl,
            width: img.width,
            height: img.height,
            format: img.format,
            fileSizeBytes: img.fileSizeBytes,
            altText: img.altText,
            displayOrder: img.displayOrder ?? idx,
            isPrimary: img.isPrimary ?? idx === 0,
          },
        });
      }
    }

    if (data.model3d !== undefined) {
      await tx.productModel.deleteMany({ where: { productId: id } });
      if (data.model3d) {
        await tx.productModel.create({
          data: {
            productId: id,
            modelUrl: data.model3d.modelUrl,
            format: data.model3d.format,
            posterImageUrl: data.model3d.posterImageUrl ?? null,
            fileSizeBytes: data.model3d.fileSizeBytes ?? null,
            altDescription: data.model3d.altDescription,
          },
        });
      }
    }

    return tx.product.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.slug !== undefined ? { slug: data.slug } : {}),
        ...(data.shortDescription !== undefined
          ? { shortDescription: data.shortDescription }
          : {}),
        ...(data.fullDescription !== undefined ? { fullDescription: data.fullDescription } : {}),
        ...(data.basePricePaise !== undefined ? { basePricePaise: data.basePricePaise } : {}),
        ...(data.originalPricePaise !== undefined
          ? { originalPricePaise: data.originalPricePaise }
          : {}),
        ...(data.categoryId !== undefined ? { categoryId: data.categoryId } : {}),
        ...(data.attributes !== undefined
          ? { attributes: data.attributes as Prisma.InputJsonValue }
          : {}),
        ...(data.specifications !== undefined
          ? { specifications: data.specifications as Prisma.InputJsonValue }
          : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        ...(data.isFeatured !== undefined ? { isFeatured: data.isFeatured } : {}),
        ...(data.isNewArrival !== undefined ? { isNewArrival: data.isNewArrival } : {}),
        ...(data.primaryColorFamily !== undefined
          ? { primaryColorFamily: data.primaryColorFamily }
          : {}),
        ...(data.primaryShade !== undefined ? { primaryShade: data.primaryShade } : {}),
        ...(data.primaryColorHex !== undefined
          ? { primaryColorHex: data.primaryColorHex }
          : {}),
        ...(data.secondaryShade !== undefined
          ? { secondaryShade: data.secondaryShade }
          : {}),
        ...(data.secondaryColorHex !== undefined
          ? { secondaryColorHex: data.secondaryColorHex }
          : {}),
        ...(data.metallicAccent !== undefined
          ? { metallicAccent: data.metallicAccent }
          : {}),
        ...(data.isDualTone !== undefined ? { isDualTone: data.isDualTone } : {}),
        ...(data.isMulticolour !== undefined ? { isMulticolour: data.isMulticolour } : {}),
        ...(data.paletteTone !== undefined ? { paletteTone: data.paletteTone } : {}),
        ...(data.fabrics !== undefined ? { fabrics: data.fabrics } : {}),
        ...(data.embroideryTechniques !== undefined
          ? { embroideryTechniques: data.embroideryTechniques }
          : {}),
        ...(data.occasions !== undefined ? { occasions: data.occasions } : {}),
        ...(data.styles !== undefined ? { styles: data.styles } : {}),
        ...(data.motifs !== undefined ? { motifs: data.motifs } : {}),
        ...(data.embellishmentLevel !== undefined
          ? { embellishmentLevel: data.embellishmentLevel }
          : {}),
        ...(data.silhouette !== undefined ? { silhouette: data.silhouette } : {}),
        ...(data.neckline !== undefined ? { neckline: data.neckline } : {}),
        ...(data.sleeveStyle !== undefined ? { sleeveStyle: data.sleeveStyle } : {}),
        ...(data.borderStyle !== undefined ? { borderStyle: data.borderStyle } : {}),
        ...(data.customizationAvailable !== undefined
          ? { customizationAvailable: data.customizationAvailable }
          : {}),
        ...(data.seoTitle !== undefined ? { seoTitle: data.seoTitle } : {}),
        ...(data.seoDescription !== undefined ? { seoDescription: data.seoDescription } : {}),
      },
      include: publicProductInclude,
    });
  });

  await Promise.all([
    recordAuditLog({
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: "PRODUCT_UPDATED",
      resourceType: "Product",
      resourceId: product.id,
      metadata: { name: product.name, slug: product.slug, isActive: product.isActive },
    }),
    syncProductToSearchIndex(
      product.id,
      product.isActive && !product.isArchived ? "UPSERT" : "DELETE"
    ),
    triggerStorefrontRevalidation({
      tags: [STOREFRONT_CACHE_TAGS.PRODUCTS, STOREFRONT_CACHE_TAGS.HOMEPAGE],
      paths: ["/", "/products", `/products/${product.slug}`],
      reason: "product_updated",
    }),
  ]);

  return product;
}

export async function archiveProduct(
  id: string,
  actor: { id: string; email: string }
) {
  const product = await prisma.product.update({
    where: { id },
    data: { isArchived: true, isActive: false },
  });

  await Promise.all([
    recordAuditLog({
      actorUserId: actor.id,
      actorEmail: actor.email,
      action: "PRODUCT_ARCHIVED",
      resourceType: "Product",
      resourceId: product.id,
      metadata: { name: product.name, slug: product.slug },
    }),
    syncProductToSearchIndex(product.id, "DELETE"),
    triggerStorefrontRevalidation({
      tags: [STOREFRONT_CACHE_TAGS.PRODUCTS, STOREFRONT_CACHE_TAGS.HOMEPAGE],
      paths: ["/", "/products", `/products/${product.slug}`],
      reason: "product_archived",
    }),
  ]);

  return product;
}
