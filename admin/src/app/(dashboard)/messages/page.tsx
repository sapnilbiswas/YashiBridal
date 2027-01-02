import React from "react";
import { listConversations, listTemplates } from "@repo/services";
import { requireDashboardUser } from "@/lib/admin-auth";
import { InboxManager } from "@/components/messages/InboxManager";

export const dynamic = "force-dynamic";

export default async function AdminMessagesPage() {
  await requireDashboardUser(["ADMIN", "CAMPAIGN_MANAGER", "ANALYST"]);
  const [conversations, approvedTemplates] = await Promise.all([
    listConversations(),
    listTemplates(true),
  ]);

  return (
    <InboxManager
      initialConversations={conversations.map((c) => ({
        ...c,
        lastMessageAt: c.lastMessageAt.toISOString(),
      }))}
      approvedTemplates={approvedTemplates.map((t) => ({
        id: t.id,
        name: t.name,
        bodyText: t.bodyText,
      }))}
    />
  );
}
