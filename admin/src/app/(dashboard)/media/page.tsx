import React from "react";
import { listAdminProducts, listMediaLibrary } from "@repo/services";
import { getCloudinaryStatus } from "@repo/integrations/cloudinary";
import { requireDashboardUser } from "@/lib/admin-auth";
import { MediaLibraryManager } from "@/components/media/MediaLibraryManager";

export const dynamic = "force-dynamic";

export default async function AdminMediaPage() {
  await requireDashboardUser(["ADMIN", "CATALOG_MANAGER"]);
  const [media, productsRes, cloudStatus] = await Promise.all([
    listMediaLibrary({ page: 1, pageSize: 100 }),
    listAdminProducts({ status: "ALL", page: 1, pageSize: 100 }),
    Promise.resolve(getCloudinaryStatus()),
  ]);

  return (
    <MediaLibraryManager
      initialItems={media.items}
      productOptions={productsRes.items.map((p) => ({ id: p.id, name: p.name }))}
      cloudinaryConfigured={cloudStatus.configured}
    />
  );
}
