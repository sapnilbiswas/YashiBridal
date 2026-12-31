import { prisma } from "@repo/database";
import { deleteCloudinaryAsset } from "@repo/integrations/cloudinary";
import { productImageInputSchema } from "@repo/validators";
import { recordAuditLog } from "./audit.service";

export async function listMediaLibrary(params: {
  page?: number;
  pageSize?: number;
  unassignedOnly?: boolean;
  search?: string;
  mediaType?: "all" | "image" | "video";
}) {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 30));
  const searchTerm = params.search?.trim();
  const where = {
    ...(params.unassignedOnly ? { productId: null } : {}),
    ...(params.mediaType === "video"
      ? { format: { in: ["mp4", "webm", "mov", "quicktime"] } }
      : params.mediaType === "image"
      ? { format: { notIn: ["mp4", "webm", "mov", "quicktime"] } }
      : {}),
    ...(searchTerm
      ? {
          OR: [
            { altText: { contains: searchTerm, mode: "insensitive" as const } },
            { cloudinaryPublicId: { contains: searchTerm, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.productImage.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        product: { select: { id: true, name: true, slug: true } },
      },
    }),
    prisma.productImage.count({ where }),
  ]);

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function registerUploadedMedia(
  rawInput: unknown,
  actor: { id: string; email: string }
) {
  const data = productImageInputSchema.parse(rawInput);
  const record = await prisma.productImage.upsert({
    where: { cloudinaryPublicId: data.cloudinaryPublicId },
    update: {
      secureUrl: data.secureUrl,
      width: data.width,
      height: data.height,
      format: data.format,
      fileSizeBytes: data.fileSizeBytes,
      altText: data.altText,
    },
    create: {
      cloudinaryPublicId: data.cloudinaryPublicId,
      secureUrl: data.secureUrl,
      width: data.width,
      height: data.height,
      format: data.format,
      fileSizeBytes: data.fileSizeBytes,
      altText: data.altText,
      displayOrder: data.displayOrder,
      isPrimary: data.isPrimary,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: "MEDIA_UPLOADED",
    resourceType: "ProductImage",
    resourceId: record.id,
    metadata: { cloudinaryPublicId: record.cloudinaryPublicId },
  });

  return record;
}

export async function updateMediaAsset(
  id: string,
  input: { altText?: string; productId?: string | null },
  actor: { id: string; email: string }
) {
  const record = await prisma.productImage.update({
    where: { id },
    data: {
      ...(input.altText !== undefined ? { altText: input.altText.trim().slice(0, 240) } : {}),
      ...(input.productId !== undefined ? { productId: input.productId || null } : {}),
    },
    include: {
      product: { select: { id: true, name: true, slug: true } },
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: "MEDIA_UPDATED",
    resourceType: "ProductImage",
    resourceId: record.id,
    metadata: { altText: record.altText, productId: record.productId },
  });

  return record;
}

export async function deleteMediaAsset(
  id: string,
  actor: { id: string; email: string }
) {
  const asset = await prisma.productImage.findUnique({ where: { id } });
  if (!asset) {
    throw new Error("Media asset not found");
  }

  await deleteCloudinaryAsset(asset.cloudinaryPublicId);
  await prisma.productImage.delete({ where: { id } });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: "MEDIA_DELETED",
    resourceType: "ProductImage",
    resourceId: id,
    metadata: { cloudinaryPublicId: asset.cloudinaryPublicId },
  });

  return { deleted: true };
}
