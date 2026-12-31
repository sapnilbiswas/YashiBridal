import React from "react";
import { prisma } from "@repo/database";
import { requireDashboardUser } from "@/lib/admin-auth";
import { UsersManager } from "@/components/settings/UsersManager";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const actor = await requireDashboardUser(["SUPER_ADMIN"]);
  const items = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      createdAt: true,
    },
  });

  return (
    <UsersManager
      currentUserId={actor.id}
      initialUsers={items.map((u) => ({
        ...u,
        createdAt: u.createdAt.toISOString(),
      }))}
    />
  );
}
