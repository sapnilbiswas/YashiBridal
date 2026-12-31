import { prisma, Prisma } from "@repo/database";
import { createSegmentSchema, segmentRulesSchema } from "@repo/validators";
import type { SegmentFilterRules } from "@repo/types";
import { recordAuditLog } from "./audit.service";

export function buildSegmentWhereInput(rawRules: unknown): Prisma.ContactWhereInput {
  const rules = segmentRulesSchema.parse(rawRules) as SegmentFilterRules;

  const where: Prisma.ContactWhereInput = {
    isArchived: false,
  };

  if (rules.excludeSuppressed !== false) {
    where.isSuppressed = false;
  }

  if (rules.consentStatuses && rules.consentStatuses.length > 0) {
    where.consentStatus = { in: rules.consentStatuses };
  }

  if (rules.tagIds && rules.tagIds.length > 0) {
    where.tags = { some: { tagId: { in: rules.tagIds } } };
  }

  if (rules.sources && rules.sources.length > 0) {
    where.source = { in: rules.sources };
  }

  if (rules.countries && rules.countries.length > 0) {
    where.country = { in: rules.countries };
  }

  if (rules.cities && rules.cities.length > 0) {
    where.city = { in: rules.cities };
  }

  if (rules.createdAfter || rules.createdBefore) {
    where.createdAt = {
      ...(rules.createdAfter ? { gte: new Date(rules.createdAfter) } : {}),
      ...(rules.createdBefore ? { lte: new Date(rules.createdBefore) } : {}),
    };
  }

  if (rules.subscribedAfter) {
    where.consentTimestamp = { gte: new Date(rules.subscribedAfter) };
  }

  if (rules.engagedCampaignId) {
    where.campaignRecipients = {
      some: {
        campaignId: rules.engagedCampaignId,
        status: { in: ["DELIVERED", "READ"] },
      },
    };
  }

  return where;
}

export async function listSegmentsWithCounts() {
  const segments = await prisma.contactSegment.findMany({
    orderBy: { createdAt: "desc" },
  });

  const enriched = await Promise.all(
    segments.map(async (seg) => {
      const where = buildSegmentWhereInput(seg.rules);
      const count = await prisma.contact.count({ where });
      return { ...seg, matchingCount: count };
    })
  );

  return enriched;
}

export async function evaluateSegmentPreviewCount(rawRules: unknown) {
  const where = buildSegmentWhereInput(rawRules);
  const totalCount = await prisma.contact.count({ where });
  const optedInEligibleCount = await prisma.contact.count({
    where: {
      ...where,
      consentStatus: "OPTED_IN",
      isSuppressed: false,
    },
  });
  return { totalCount, optedInEligibleCount };
}

export async function createSegment(
  rawInput: unknown,
  actor: { id: string; email: string }
) {
  const data = createSegmentSchema.parse(rawInput);
  const seg = await prisma.contactSegment.create({
    data: {
      name: data.name,
      description: data.description,
      rules: data.rules as Prisma.InputJsonValue,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: "SEGMENT_CREATED",
    resourceType: "ContactSegment",
    resourceId: seg.id,
    metadata: { name: seg.name },
  });

  return seg;
}

export async function updateSegment(
  id: string,
  rawInput: unknown,
  actor: { id: string; email: string }
) {
  const data = createSegmentSchema.partial().parse(rawInput);
  const seg = await prisma.contactSegment.update({
    where: { id },
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.rules !== undefined ? { rules: data.rules as Prisma.InputJsonValue } : {}),
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: "SEGMENT_UPDATED",
    resourceType: "ContactSegment",
    resourceId: seg.id,
  });

  return seg;
}

export async function deleteSegment(
  id: string,
  actor: { id: string; email: string }
) {
  const deleted = await prisma.contactSegment.delete({ where: { id } });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: "SEGMENT_DELETED",
    resourceType: "ContactSegment",
    resourceId: id,
    metadata: { name: deleted.name },
  });

  return { deleted: true };
}
