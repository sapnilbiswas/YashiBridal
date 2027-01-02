import React from "react";
import {
  getAdminSearchOverview,
  listSearchColorDefinitions,
  listSearchSynonymRules,
} from "@repo/services";
import { requireDashboardUser } from "@/lib/admin-auth";
import { SearchManager } from "@/components/search/SearchManager";

export const dynamic = "force-dynamic";

export default async function AdminColorsPage() {
  const user = await requireDashboardUser(["ADMIN", "CATALOG_MANAGER"]);

  const [overview, colors, synonyms] = await Promise.all([
    getAdminSearchOverview(),
    listSearchColorDefinitions(),
    listSearchSynonymRules(),
  ]);

  return (
    <SearchManager
      initialOverview={overview}
      initialColors={colors}
      initialSynonyms={synonyms}
      defaultTab="colors"
      colorsOnly={user.role === "ADMIN"}
    />
  );
}
