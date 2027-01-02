import React from "react";
import { listContacts, listContactTags } from "@repo/services";
import { requireDashboardUser } from "@/lib/admin-auth";
import { ContactsManager } from "@/components/contacts/ContactsManager";

export const dynamic = "force-dynamic";

export default async function AdminContactsPage() {
  await requireDashboardUser(["ADMIN", "CAMPAIGN_MANAGER", "ANALYST"]);
  const [contactsRes, tags] = await Promise.all([
    listContacts({ page: 1, pageSize: 25 }),
    listContactTags(),
  ]);

  return (
    <ContactsManager
      initialContacts={contactsRes.items}
      initialTotal={contactsRes.total}
      tags={tags}
    />
  );
}
