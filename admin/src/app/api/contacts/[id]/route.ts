import { NextRequest, NextResponse } from "next/server";
import {
  archiveContact,
  getContactDetail,
  updateContact,
  updateContactConsentAdmin,
} from "@repo/services";
import { ConsentStatus } from "@repo/database";
import { withAdminApiAuth } from "@/lib/admin-auth";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CAMPAIGN_MANAGER", "ANALYST"], async () => {
    const { id } = await params;
    const item = await getContactDetail(id);
    if (!item) {
      return NextResponse.json(
        { error: { code: "NOT_FOUND", message: "Contact not found" } },
        { status: 404 }
      );
    }
    return NextResponse.json({ item });
  });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CAMPAIGN_MANAGER"], async (user) => {
    const { id } = await params;
    const body = (await req.json()) as {
      consentStatus?: ConsentStatus;
      consentSource?: string;
      consentEvidenceRef?: string;
      [key: string]: unknown;
    };

    if (body.consentStatus) {
      const updated = await updateContactConsentAdmin(
        id,
        body.consentStatus,
        body.consentSource ?? "ADMIN_UPDATE",
        body.consentEvidenceRef ?? null,
        user
      );
      return NextResponse.json({ item: updated });
    }

    const updated = await updateContact(id, body, user);
    return NextResponse.json({ item: updated });
  });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CAMPAIGN_MANAGER"], async (user) => {
    const { id } = await params;
    const item = await archiveContact(id, user);
    return NextResponse.json({ item });
  });
}
