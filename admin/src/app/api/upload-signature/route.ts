import { NextRequest, NextResponse } from "next/server";
import { generateSignedUploadParams, getCloudinaryStatus } from "@repo/integrations/cloudinary";
import { withAdminApiAuth } from "@/lib/admin-auth";

export async function POST(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CATALOG_MANAGER"], async () => {
    const status = getCloudinaryStatus();
    if (!status.configured) {
      return NextResponse.json(
        {
          error: {
            code: "CLOUDINARY_NOT_CONFIGURED",
            message:
              "Cloudinary credentials are not configured in environment variables.",
          },
        },
        { status: 503 }
      );
    }

    const body = (await req.json().catch(() => ({}))) as { folder?: string };
    const signed = generateSignedUploadParams(body.folder || "yashibridal/products");
    return NextResponse.json(signed);
  });
}
