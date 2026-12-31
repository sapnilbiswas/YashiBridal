import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@repo/database";
import { withAdminApiAuth } from "@/lib/admin-auth";

export async function GET(req: NextRequest) {
  return withAdminApiAuth(req.headers, undefined, async () => {
    const q = req.nextUrl.searchParams.get("q")?.trim() ?? "";
    const mode = req.nextUrl.searchParams.get("mode") ?? "search";

    if (mode === "alerts") {
      const [failedCampaigns, failedSyncJobs, unreadConversations] = await Promise.all([
        prisma.campaign.findMany({
          where: { status: "FAILED" },
          orderBy: { updatedAt: "desc" },
          take: 5,
          select: { id: true, name: true, updatedAt: true },
        }),
        prisma.searchSyncJob.count({ where: { status: "FAILED" } }),
        prisma.conversation.count({ where: { unreadCount: { gt: 0 } } }),
      ]);

      return NextResponse.json({
        failedCampaigns,
        failedSyncJobs,
        unreadConversations,
      });
    }

    if (!q || q.length < 2) {
      return NextResponse.json({ products: [], contacts: [], campaigns: [] });
    }

    const [products, contacts, campaigns] = await Promise.all([
      prisma.product.findMany({
        where: {
          isArchived: false,
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { slug: { contains: q, mode: "insensitive" } },
          ],
        },
        take: 5,
        orderBy: { updatedAt: "desc" },
        select: { id: true, name: true, slug: true, isActive: true },
      }),
      prisma.contact.findMany({
        where: {
          isArchived: false,
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { normalizedPhone: { contains: q } },
          ],
        },
        take: 5,
        orderBy: { updatedAt: "desc" },
        select: { id: true, name: true, normalizedPhone: true, consentStatus: true },
      }),
      prisma.campaign.findMany({
        where: { name: { contains: q, mode: "insensitive" } },
        take: 5,
        orderBy: { createdAt: "desc" },
        select: { id: true, name: true, status: true, eligibleCount: true },
      }),
    ]);

    return NextResponse.json({ products, contacts, campaigns });
  });
}
