import React from "react";
import {
  getHomepageSections,
  getStoreSettings,
  listAdminCollections,
  listAdminProducts,
  listMediaLibrary,
} from "@repo/services";
import { requireDashboardUser } from "@/lib/admin-auth";
import { AppearanceForm } from "@/components/forms/AppearanceForm";

export const dynamic = "force-dynamic";

export default async function AdminAppearancePage() {
  await requireDashboardUser(["CATALOG_MANAGER"]);
  const [settings, sections, productsRes, collections, mediaRes] = await Promise.all([
    getStoreSettings(),
    getHomepageSections(),
    listAdminProducts({ status: "ACTIVE", page: 1, pageSize: 100 }),
    listAdminCollections(),
    listMediaLibrary({ page: 1, pageSize: 40 }),
  ]);

  return (
    <AppearanceForm
      initialSettings={{
        ...settings,
        promotionalBanner: (settings.promotionalBanner ?? {}) as Record<string, unknown>,
      }}
      initialSections={sections.map((s) => ({
        ...s,
        config: (s.config ?? {}) as Record<string, unknown>,
      }))}
      productOptions={productsRes.items.map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
      }))}
      collectionOptions={collections.map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
      }))}
      mediaOptions={mediaRes.items.map((m) => ({
        id: m.id,
        secureUrl: m.secureUrl,
        altText: m.altText,
        format: m.format,
      }))}
      storefrontUrl={process.env.STOREFRONT_URL || "http://localhost:3000"}
    />
  );
}
