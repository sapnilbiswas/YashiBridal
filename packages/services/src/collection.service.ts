import { prisma } from "@repo/database";
import { STOREFRONT_CACHE_TAGS } from "@repo/config";
import { triggerStorefrontRevalidation } from "@repo/integrations/revalidation";
import { createCollectionSchema, updateCollectionSchema } from "@repo/validators";
import { recordAuditLog } from "./audit.service";
import { syncCategoryOrCollectionProducts } from "./search-sync.service";

export async function listPublicCollections(featuredOnly = false) {
  return prisma.collection.findMany({
    where: {
      isActive: true,
      isArchived: false,
      ...(featuredOnly ? { isFeatured: true } : {}),
    },
    orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    include: {
      _count: {
        select: {
          products: { where: { product: { isActive: true, isArchived: false } } },
        },
      },
    },
  });
}

export async function getPublicCollectionBySlug(slug: string) {
  return prisma.collection.findFirst({
    where: { slug, isActive: true, isArchived: false },
  });
}

export async function listAdminCollections(includeArchived = false) {
  return prisma.collection.findMany({
    where: includeArchived ? {} : { isArchived: false },
    orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    include: {
      _count: { select: { products: true } },
      products: {
        select: { productId: true },
        orderBy: { displayOrder: "asc" },
      },
    },
  });
}

export async function createCollection(
  rawInput: unknown,
  actor: { id: string; email: string }
) {
  const { productIds, ...data } = createCollectionSchema.parse(rawInput);

  const collection = await prisma.collection.create({
    data: {
      ...data,
      ...(productIds && productIds.length > 0
        ? {
            products: {
              create: productIds.map((pid, idx) => ({
                productId: pid,
                displayOrder: idx,
              })),
            },
          }
        : {}),
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: "COLLECTION_CREATED",
    resourceType: "Collection",
    resourceId: collection.id,
    metadata: { name: collection.name, slug: collection.slug },
  });

  await triggerStorefrontRevalidation({
    tags: [STOREFRONT_CACHE_TAGS.COLLECTIONS, STOREFRONT_CACHE_TAGS.HOMEPAGE],
    paths: ["/", "/products", `/collections/${collection.slug}`],
    reason: "collection_created",
  });

  return collection;
}

export async function updateCollection(
  id: string,
  rawInput: unknown,
  actor: { id: string; email: string }
) {
  const { productIds, ...data } = updateCollectionSchema.parse(rawInput);

  const collection = await prisma.$transaction(async (tx) => {
    if (productIds !== undefined) {
      await tx.productCollection.deleteMany({ where: { collectionId: id } });
      if (productIds.length > 0) {
        await tx.productCollection.createMany({
          data: productIds.map((pid, idx) => ({
            collectionId: id,
            productId: pid,
            displayOrder: idx,
          })),
        });
      }
    }
    return tx.collection.update({ where: { id }, data });
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: "COLLECTION_UPDATED",
    resourceType: "Collection",
    resourceId: collection.id,
    metadata: { name: collection.name, slug: collection.slug },
  });

  await syncCategoryOrCollectionProducts("COLLECTION", collection.id);

  await triggerStorefrontRevalidation({
    tags: [STOREFRONT_CACHE_TAGS.COLLECTIONS, STOREFRONT_CACHE_TAGS.HOMEPAGE],
    paths: ["/", "/products", `/collections/${collection.slug}`],
    reason: "collection_updated",
  });

  return collection;
}

export async function archiveCollection(
  id: string,
  actor: { id: string; email: string }
) {
  const collection = await prisma.collection.update({
    where: { id },
    data: { isArchived: true, isActive: false },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: "COLLECTION_ARCHIVED",
    resourceType: "Collection",
    resourceId: collection.id,
    metadata: { name: collection.name },
  });

  await triggerStorefrontRevalidation({
    tags: [STOREFRONT_CACHE_TAGS.COLLECTIONS, STOREFRONT_CACHE_TAGS.HOMEPAGE],
    paths: ["/", "/products", "/collections"],
    reason: "collection_archived",
  });

  return collection;
}
