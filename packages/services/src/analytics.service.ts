import { prisma, AnalyticsEventType } from "@repo/database";
import { analyticsEventSchema } from "@repo/validators";

export async function recordAnalyticsEvent(rawInput: unknown) {
  const data = analyticsEventSchema.parse(rawInput);

  return prisma.analyticsEvent.create({
    data: {
      eventType: data.eventType as AnalyticsEventType,
      productId: data.productId ?? null,
      categoryId: data.categoryId ?? null,
      collectionId: data.collectionId ?? null,
      campaignId: data.campaignId ?? null,
      searchQuery: data.searchQuery ?? null,
      searchResultCount: data.searchResultCount ?? null,
      searchEngine: data.searchEngine ?? null,
      path: data.path ?? null,
      utmSource: data.utmSource ?? null,
      utmCampaign: data.utmCampaign ?? null,
    },
  });
}

export async function getAdminDashboardOverview(days = 30) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const [
    totalProducts,
    activeProducts,
    inactiveProducts,
    totalCategories,
    totalCollections,
    productViews,
    whatsappOrderClicks,
    totalContacts,
    optedInContacts,
    optedOutContacts,
    suppressedContacts,
    totalCampaigns,
    activeCampaigns,
    scheduledCampaigns,
    recipientStats,
    campaignCostAgg,
    recentCampaigns,
    recentConversations,
    failedCampaigns,
    upcomingCampaigns,
    recentAuditLogs,
    searchCount,
    categoryViews,
    topViewedGroups,
    topEnquiredGroups,
    rawRecentEvents,
  ] = await Promise.all([
    prisma.product.count({ where: { isArchived: false } }),
    prisma.product.count({ where: { isArchived: false, isActive: true } }),
    prisma.product.count({ where: { isArchived: false, isActive: false } }),
    prisma.category.count({ where: { isArchived: false } }),
    prisma.collection.count({ where: { isArchived: false } }),
    prisma.analyticsEvent.count({
      where: { eventType: "PRODUCT_VIEW", createdAt: { gte: since } },
    }),
    prisma.analyticsEvent.count({
      where: { eventType: "WHATSAPP_ORDER_CLICK", createdAt: { gte: since } },
    }),
    prisma.contact.count({ where: { isArchived: false } }),
    prisma.contact.count({
      where: { isArchived: false, consentStatus: "OPTED_IN", isSuppressed: false },
    }),
    prisma.contact.count({
      where: { isArchived: false, consentStatus: "OPTED_OUT" },
    }),
    prisma.contact.count({ where: { isArchived: false, isSuppressed: true } }),
    prisma.campaign.count(),
    prisma.campaign.count({ where: { status: { in: ["RUNNING", "QUEUED"] } } }),
    prisma.campaign.count({ where: { status: "SCHEDULED" } }),
    prisma.campaignRecipient.groupBy({
      by: ["status"],
      _count: { _all: true },
    }),
    prisma.campaign.aggregate({
      where: { isDryRun: false },
      _sum: { estimatedCostPaise: true },
    }),
    prisma.campaign.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { template: { select: { name: true, category: true } } },
    }),
    prisma.conversation.findMany({
      orderBy: { lastMessageAt: "desc" },
      take: 5,
    }),
    prisma.campaign.findMany({
      where: { status: "FAILED" },
      orderBy: { updatedAt: "desc" },
      take: 5,
      select: { id: true, name: true, eligibleCount: true, updatedAt: true },
    }),
    prisma.campaign.findMany({
      where: { status: "SCHEDULED" },
      orderBy: { scheduledAt: "asc" },
      take: 5,
      include: { template: { select: { name: true } } },
    }),
    prisma.adminAuditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        actorEmail: true,
        action: true,
        resourceType: true,
        resourceId: true,
        createdAt: true,
      },
    }),
    prisma.analyticsEvent.count({
      where: { eventType: "SEARCH", createdAt: { gte: since } },
    }),
    prisma.analyticsEvent.count({
      where: { eventType: "CATEGORY_VIEW", createdAt: { gte: since } },
    }),
    prisma.analyticsEvent.groupBy({
      by: ["productId"],
      where: {
        eventType: "PRODUCT_VIEW",
        productId: { not: null },
        createdAt: { gte: since },
      },
      _count: { productId: true },
      orderBy: { _count: { productId: "desc" } },
      take: 5,
    }),
    prisma.analyticsEvent.groupBy({
      by: ["productId"],
      where: {
        eventType: "WHATSAPP_ORDER_CLICK",
        productId: { not: null },
        createdAt: { gte: since },
      },
      _count: { productId: true },
      orderBy: { _count: { productId: "desc" } },
      take: 5,
    }),
    prisma.analyticsEvent.findMany({
      where: {
        eventType: { in: ["PRODUCT_VIEW", "WHATSAPP_ORDER_CLICK"] },
        createdAt: { gte: since },
      },
      select: { eventType: true, createdAt: true },
      orderBy: { createdAt: "asc" },
      take: 5000,
    }),
  ]);

  const productIds = Array.from(
    new Set([
      ...topViewedGroups.map((g) => g.productId!).filter(Boolean),
      ...topEnquiredGroups.map((g) => g.productId!).filter(Boolean),
    ])
  );
  const productMap = new Map<string, { id: string; name: string; slug: string }>();
  if (productIds.length > 0) {
    const prods = await prisma.product.findMany({
      where: { id: { in: productIds } },
      select: { id: true, name: true, slug: true },
    });
    for (const p of prods) productMap.set(p.id, p);
  }

  const recipientCounts: Record<string, number> = {};
  for (const r of recipientStats) {
    recipientCounts[r.status] = r._count._all;
  }

  const submitted =
    (recipientCounts.SUBMITTED ?? 0) +
    (recipientCounts.SENT ?? 0) +
    (recipientCounts.DELIVERED ?? 0) +
    (recipientCounts.READ ?? 0);
  const sent =
    (recipientCounts.SENT ?? 0) +
    (recipientCounts.DELIVERED ?? 0) +
    (recipientCounts.READ ?? 0);
  const delivered =
    (recipientCounts.DELIVERED ?? 0) + (recipientCounts.READ ?? 0);
  const read = recipientCounts.READ ?? 0;
  const failed = recipientCounts.FAILED ?? 0;

  // Daily trend series for Recharts
  const dailyMap = new Map<string, { date: string; views: number; enquiries: number }>();
  for (const ev of rawRecentEvents) {
    const dayKey = ev.createdAt.toISOString().slice(0, 10);
    const entry = dailyMap.get(dayKey) ?? { date: dayKey, views: 0, enquiries: 0 };
    if (ev.eventType === "PRODUCT_VIEW") entry.views++;
    if (ev.eventType === "WHATSAPP_ORDER_CLICK") entry.enquiries++;
    dailyMap.set(dayKey, entry);
  }

  return {
    catalogue: {
      totalProducts,
      activeProducts,
      inactiveProducts,
      totalCategories,
      totalCollections,
      productViews,
      whatsappOrderClicks,
      searchCount,
      categoryViews,
      mostViewedProducts: topViewedGroups
        .map((g) => ({
          product: productMap.get(g.productId!),
          count: g._count.productId,
        }))
        .filter((x) => Boolean(x.product)),
      mostEnquiredProducts: topEnquiredGroups
        .map((g) => ({
          product: productMap.get(g.productId!),
          count: g._count.productId,
        }))
        .filter((x) => Boolean(x.product)),
    },
    whatsapp: {
      totalContacts,
      optedInContacts,
      optedOutContacts,
      suppressedContacts,
      totalCampaigns,
      activeCampaigns,
      scheduledCampaigns,
      messagesSubmitted: submitted,
      messagesSent: sent,
      messagesDelivered: delivered,
      messagesRead: read,
      failedMessages: failed,
      deliveryRate: submitted > 0 ? Math.round((delivered / submitted) * 1000) / 10 : 0,
      estimatedCampaignCostPaise: campaignCostAgg._sum.estimatedCostPaise ?? 0,
    },
    trends: Array.from(dailyMap.values()),
    recentCampaigns,
    recentConversations,
    failedCampaigns,
    upcomingCampaigns,
    recentAuditLogs,
  };
}
