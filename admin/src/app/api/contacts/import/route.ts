import { NextRequest, NextResponse } from "next/server";
import {
  importContactsBulk,
  parseCsvRows,
  parseXlsxRows,
} from "@repo/services";
import { withAdminApiAuth } from "@/lib/admin-auth";

export async function POST(req: NextRequest) {
  return withAdminApiAuth(req.headers, ["ADMIN", "CAMPAIGN_MANAGER"], async (user) => {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: { code: "MISSING_FILE", message: "Upload a CSV or XLSX file." } },
        { status: 400 }
      );
    }

    if (file.size > 15 * 1024 * 1024) {
      return NextResponse.json(
        { error: { code: "FILE_TOO_LARGE", message: "Maximum upload size is 15 MB." } },
        { status: 400 }
      );
    }

    const nameCol = String(formData.get("nameColumn") || "name");
    const phoneCol = String(formData.get("phoneColumn") || "phone");
    const emailCol = String(formData.get("emailColumn") || "email");
    const cityCol = String(formData.get("cityColumn") || "city");
    const tagsCol = String(formData.get("tagsColumn") || "tags");
    const duplicateStrategy =
      formData.get("duplicateStrategy") === "UPDATE_NON_CONSENT"
        ? "UPDATE_NON_CONSENT"
        : "SKIP";
    const markConsentOptedIn = formData.get("markConsentOptedIn") === "true";
    const consentEvidenceRef = String(formData.get("consentEvidenceRef") || "");

    const mapping = {
      name: nameCol,
      phone: phoneCol,
      email: emailCol,
      city: cityCol,
      tags: tagsCol,
    };

    const ext = file.name.toLowerCase().endsWith(".xlsx") ? "XLSX" : "CSV";
    const buf = Buffer.from(await file.arrayBuffer());
    const rows =
      ext === "XLSX"
        ? await parseXlsxRows(buf, mapping)
        : parseCsvRows(buf.toString("utf8"), mapping);

    const result = await importContactsBulk(
      {
        fileName: file.name,
        fileType: ext,
        rows,
        duplicateStrategy,
        markConsentOptedIn,
        consentSource: "ADMIN_BULK_IMPORT",
        consentEvidenceRef: consentEvidenceRef || undefined,
      },
      user
    );

    return NextResponse.json({ importSummary: result }, { status: 201 });
  });
}
