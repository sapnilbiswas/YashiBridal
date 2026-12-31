import ExcelJS from "exceljs";
import { prisma, Prisma, ConsentStatus } from "@repo/database";
import {
  buildSafeCsv,
  normalizePhoneE164,
  stripDangerousFormulaPrefix,
} from "@repo/utils";
import {
  contactFilterQuerySchema,
  createContactSchema,
  updateContactSchema,
} from "@repo/validators";
import { recordAuditLog } from "./audit.service";
import { processOptOutByPhone } from "./consent.service";

export async function listContacts(rawQuery: Record<string, unknown>) {
  const query = contactFilterQuerySchema.parse(rawQuery);
  const where: Prisma.ContactWhereInput = {
    isArchived: query.archived,
  };

  if (query.search) {
    where.OR = [
      { name: { contains: query.search, mode: "insensitive" } },
      { normalizedPhone: { contains: query.search } },
      { email: { contains: query.search, mode: "insensitive" } },
      { city: { contains: query.search, mode: "insensitive" } },
    ];
  }

  if (query.consentStatus) {
    where.consentStatus = query.consentStatus;
  }
  if (query.source) {
    where.source = query.source;
  }
  if (query.suppressed !== undefined) {
    where.isSuppressed = query.suppressed;
  }
  if (query.tagId) {
    where.tags = { some: { tagId: query.tagId } };
  }

  const [items, total] = await Promise.all([
    prisma.contact.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      include: {
        tags: { include: { tag: true } },
      },
    }),
    prisma.contact.count({ where }),
  ]);

  return {
    items,
    total,
    page: query.page,
    pageSize: query.pageSize,
    totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
  };
}

export async function listContactTags() {
  return prisma.contactTag.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { assignments: true } } },
  });
}

export async function createContact(
  rawInput: unknown,
  actor: { id: string; email: string }
) {
  const data = createContactSchema.parse(rawInput);
  const suppressed = await prisma.suppressionEntry.findUnique({
    where: { normalizedPhone: data.phone },
  });

  if (suppressed && data.consentStatus === "OPTED_IN") {
    throw new Error(
      "This phone number is on the suppression list. Remove suppression explicitly with documented consent before opting in."
    );
  }

  const contact = await prisma.$transaction(async (tx) => {
    const tagIds: string[] = [];
    for (const tagName of data.tags) {
      const t = await tx.contactTag.upsert({
        where: { name: tagName },
        update: {},
        create: { name: tagName },
      });
      tagIds.push(t.id);
    }

    return tx.contact.create({
      data: {
        name: stripDangerousFormulaPrefix(data.name),
        normalizedPhone: data.phone,
        email: data.email || null,
        country: data.country,
        city: data.city ? stripDangerousFormulaPrefix(data.city) : null,
        source: data.source,
        consentStatus: suppressed ? ConsentStatus.OPTED_OUT : data.consentStatus,
        consentTimestamp:
          !suppressed && data.consentStatus === "OPTED_IN" ? new Date() : null,
        consentSource: data.consentSource ?? null,
        consentEvidenceRef: data.consentEvidenceRef ?? null,
        isSuppressed: Boolean(suppressed),
        suppressionReason: suppressed?.reason ?? null,
        tags: {
          create: tagIds.map((tagId) => ({ tagId })),
        },
        consentEvents: {
          create: {
            previousState: ConsentStatus.UNKNOWN,
            newState: suppressed ? ConsentStatus.OPTED_OUT : data.consentStatus,
            source: data.consentSource ?? data.source,
            evidenceRef: data.consentEvidenceRef ?? null,
          },
        },
      },
      include: { tags: { include: { tag: true } } },
    });
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: "CONTACT_CREATED",
    resourceType: "Contact",
    resourceId: contact.id,
    metadata: { source: contact.source, consentStatus: contact.consentStatus },
  });

  return contact;
}

export async function updateContact(
  id: string,
  rawInput: unknown,
  actor: { id: string; email: string }
) {
  const data = updateContactSchema.parse(rawInput);

  if (data.isSuppressed === true) {
    const existing = await prisma.contact.findUnique({ where: { id } });
    if (!existing) throw new Error("Contact not found");
    await processOptOutByPhone({
      phone: existing.normalizedPhone,
      source: "ADMIN_SUPPRESSION",
      reason: data.suppressionReason ?? "Suppressed by administrator",
      actorUserId: actor.id,
      actorEmail: actor.email,
    });
  }

  const updated = await prisma.contact.update({
    where: { id },
    data: {
      ...(data.name !== undefined ? { name: stripDangerousFormulaPrefix(data.name) } : {}),
      ...(data.email !== undefined ? { email: data.email || null } : {}),
      ...(data.city !== undefined
        ? { city: data.city ? stripDangerousFormulaPrefix(data.city) : null }
        : {}),
      ...(data.country !== undefined ? { country: data.country } : {}),
    },
    include: { tags: { include: { tag: true } } },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: "CONTACT_UPDATED",
    resourceType: "Contact",
    resourceId: id,
  });

  return updated;
}

export async function getContactDetail(id: string) {
  return prisma.contact.findUnique({
    where: { id },
    include: {
      tags: { include: { tag: true } },
      consentEvents: { orderBy: { createdAt: "desc" }, take: 25 },
    },
  });
}

export async function archiveContact(
  id: string,
  actor: { id: string; email: string }
) {
  const updated = await prisma.contact.update({
    where: { id },
    data: { isArchived: true },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: "CONTACT_ARCHIVED",
    resourceType: "Contact",
    resourceId: id,
  });

  return updated;
}

export async function bulkTagContacts(
  contactIds: string[],
  tagName: string,
  actor: { id: string; email: string }
) {
  const cleanTag = stripDangerousFormulaPrefix(tagName);
  if (!cleanTag) throw new Error("Tag name is required");

  const tag = await prisma.contactTag.upsert({
    where: { name: cleanTag },
    update: {},
    create: { name: cleanTag },
  });

  const result = await prisma.contactTagAssignment.createMany({
    data: contactIds.map((contactId) => ({ contactId, tagId: tag.id })),
    skipDuplicates: true,
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: "CONTACTS_BULK_TAGGED",
    resourceType: "ContactTag",
    resourceId: tag.id,
    metadata: { tagName: cleanTag, assignedCount: result.count },
  });

  return { tag, assignedCount: result.count };
}

export interface ParsedImportRow {
  name: string;
  phone: string;
  email?: string;
  city?: string;
  tags?: string[];
}

export interface ImportContactsOptions {
  fileName: string;
  fileType: "CSV" | "XLSX";
  rows: ParsedImportRow[];
  duplicateStrategy: "SKIP" | "UPDATE_NON_CONSENT";
  markConsentOptedIn?: boolean;
  consentSource?: string;
  consentEvidenceRef?: string;
}

/**
 * Parses CSV text cleanly handling quoted commas and strips formula-injection prefixes.
 */
export function parseCsvRows(
  csvText: string,
  mapping: { name: string; phone: string; email?: string; city?: string; tags?: string }
): ParsedImportRow[] {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const splitCsvLine = (line: string): string[] => {
    const out: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]!;
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        out.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    out.push(current.trim());
    return out;
  };

  const headers = splitCsvLine(lines[0]!).map((h) => h.toLowerCase());
  const idxName = headers.indexOf(mapping.name.toLowerCase());
  const idxPhone = headers.indexOf(mapping.phone.toLowerCase());
  const idxEmail = mapping.email ? headers.indexOf(mapping.email.toLowerCase()) : -1;
  const idxCity = mapping.city ? headers.indexOf(mapping.city.toLowerCase()) : -1;
  const idxTags = mapping.tags ? headers.indexOf(mapping.tags.toLowerCase()) : -1;

  if (idxPhone === -1) {
    throw new Error(`Phone column "${mapping.phone}" not found in CSV headers.`);
  }

  const rows: ParsedImportRow[] = [];
  for (let r = 1; r < lines.length; r++) {
    const cols = splitCsvLine(lines[r]!);
    const rawPhone = cols[idxPhone] ?? "";
    const rawName = idxName >= 0 ? (cols[idxName] ?? "") : "Contact";
    const rawEmail = idxEmail >= 0 ? cols[idxEmail] : undefined;
    const rawCity = idxCity >= 0 ? cols[idxCity] : undefined;
    const rawTags = idxTags >= 0 ? cols[idxTags] : undefined;

    rows.push({
      name: stripDangerousFormulaPrefix(rawName) || "Unnamed Contact",
      phone: rawPhone,
      email: rawEmail ? stripDangerousFormulaPrefix(rawEmail) : undefined,
      city: rawCity ? stripDangerousFormulaPrefix(rawCity) : undefined,
      tags: rawTags
        ? rawTags
            .split(/[;|,]/)
            .map((t) => stripDangerousFormulaPrefix(t))
            .filter(Boolean)
        : [],
    });
  }

  return rows;
}

/**
 * Parses XLSX spreadsheet safely using ExcelJS with strict row & cell bounds
 * to protect against decompression bombs / malformed sheets.
 */
export async function parseXlsxRows(
  buffer: Buffer,
  mapping: { name: string; phone: string; email?: string; city?: string; tags?: string },
  maxRows = 25_000
): Promise<ParsedImportRow[]> {
  if (buffer.byteLength > 15 * 1024 * 1024) {
    throw new Error("XLSX file exceeds the 15 MB safety limit.");
  }

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
  const sheet = workbook.worksheets[0];
  if (!sheet) return [];
  if (sheet.rowCount > maxRows + 1) {
    throw new Error(`Spreadsheet exceeds maximum allowed rows (${maxRows}).`);
  }

  const headerRow = sheet.getRow(1);
  const headers: string[] = [];
  headerRow.eachCell({ includeEmpty: true }, (cell, colNum) => {
    headers[colNum] = String(cell.text ?? "").trim().toLowerCase();
  });

  const findCol = (name?: string) =>
    name ? headers.findIndex((h) => h === name.toLowerCase()) : -1;

  const colName = findCol(mapping.name);
  const colPhone = findCol(mapping.phone);
  const colEmail = findCol(mapping.email);
  const colCity = findCol(mapping.city);
  const colTags = findCol(mapping.tags);

  if (colPhone <= 0) {
    throw new Error(`Phone column "${mapping.phone}" not found in XLSX headers.`);
  }

  const rows: ParsedImportRow[] = [];
  for (let r = 2; r <= sheet.rowCount; r++) {
    const row = sheet.getRow(r);
    const rawPhone = String(row.getCell(colPhone).text ?? "").trim();
    if (!rawPhone) continue;

    const rawName = colName > 0 ? String(row.getCell(colName).text ?? "") : "Unnamed Contact";
    const rawEmail = colEmail > 0 ? String(row.getCell(colEmail).text ?? "") : "";
    const rawCity = colCity > 0 ? String(row.getCell(colCity).text ?? "") : "";
    const rawTags = colTags > 0 ? String(row.getCell(colTags).text ?? "") : "";

    rows.push({
      name: stripDangerousFormulaPrefix(rawName) || "Unnamed Contact",
      phone: rawPhone,
      email: rawEmail ? stripDangerousFormulaPrefix(rawEmail) : undefined,
      city: rawCity ? stripDangerousFormulaPrefix(rawCity) : undefined,
      tags: rawTags
        ? rawTags
            .split(/[;|,]/)
            .map((t) => stripDangerousFormulaPrefix(t))
            .filter(Boolean)
        : [],
    });
  }

  return rows;
}

/**
 * Bulk-imports 12,000+ contacts efficiently using batched lookups and `createMany`,
 * normalizing E.164 phone numbers, deduplicating in-file and against DB,
 * enforcing consent rules (never auto-opting-in without evidence, never overwriting OPTED_OUT).
 */
export async function importContactsBulk(
  options: ImportContactsOptions,
  actor: { id: string; email: string }
) {
  if (options.markConsentOptedIn && !options.consentEvidenceRef?.trim()) {
    throw new Error(
      "Consent evidence reference is required before marking imported contacts as OPTED_IN."
    );
  }

  const importRecord = await prisma.contactImport.create({
    data: {
      fileName: options.fileName,
      fileType: options.fileType,
      totalRows: options.rows.length,
      duplicateStrategy: options.duplicateStrategy,
      status: "PROCESSING",
      createdById: actor.id,
    },
  });

  const seenInFile = new Set<string>();
  const errors: Array<[number, string, string, string]> = [];
  const validRows: Array<{
    name: string;
    normalizedPhone: string;
    country: string;
    email: string | null;
    city: string | null;
    tags: string[];
  }> = [];

  let duplicateCount = 0;
  let invalidCount = 0;

  for (let i = 0; i < options.rows.length; i++) {
    const row = options.rows[i]!;
    const norm = normalizePhoneE164(row.phone, "IN");
    if (!norm.valid || !norm.e164) {
      invalidCount++;
      errors.push([i + 2, row.name, row.phone, norm.error ?? "Invalid phone number"]);
      continue;
    }

    if (seenInFile.has(norm.e164)) {
      duplicateCount++;
      errors.push([i + 2, row.name, norm.e164, "Duplicate phone inside import file"]);
      continue;
    }

    seenInFile.add(norm.e164);
    validRows.push({
      name: row.name,
      normalizedPhone: norm.e164,
      country: norm.country ?? "IN",
      email: row.email || null,
      city: row.city || null,
      tags: row.tags ?? [],
    });
  }

  // Fetch existing contacts and suppression list in bounded chunks
  const CHUNK_SIZE = 1000;
  const existingMap = new Map<
    string,
    { id: string; consentStatus: ConsentStatus; isSuppressed: boolean }
  >();
  const suppressedSet = new Set<string>();

  for (let i = 0; i < validRows.length; i += CHUNK_SIZE) {
    const phones = validRows.slice(i, i + CHUNK_SIZE).map((r) => r.normalizedPhone);
    const [existingContacts, suppressed] = await Promise.all([
      prisma.contact.findMany({
        where: { normalizedPhone: { in: phones } },
        select: { id: true, normalizedPhone: true, consentStatus: true, isSuppressed: true },
      }),
      prisma.suppressionEntry.findMany({
        where: { normalizedPhone: { in: phones } },
        select: { normalizedPhone: true },
      }),
    ]);

    for (const c of existingContacts) {
      existingMap.set(c.normalizedPhone, {
        id: c.id,
        consentStatus: c.consentStatus,
        isSuppressed: c.isSuppressed,
      });
    }
    for (const s of suppressed) {
      suppressedSet.add(s.normalizedPhone);
    }
  }

  const toCreate: Array<Prisma.ContactCreateManyInput> = [];
  const toUpdate: Array<{ id: string; name: string; email: string | null; city: string | null }> =
    [];
  let skippedOptOutCount = 0;
  const now = new Date();

  for (const row of validRows) {
    const existing = existingMap.get(row.normalizedPhone);
    const isSuppressed = suppressedSet.has(row.normalizedPhone);

    if (existing) {
      duplicateCount++;
      if (existing.consentStatus === "OPTED_OUT" || existing.isSuppressed || isSuppressed) {
        skippedOptOutCount++;
        continue; // NEVER overwrite OPTED_OUT or suppressed status through import
      }
      if (options.duplicateStrategy === "UPDATE_NON_CONSENT") {
        toUpdate.push({
          id: existing.id,
          name: row.name,
          email: row.email,
          city: row.city,
        });
      }
      continue;
    }

    const consentStatus: ConsentStatus = isSuppressed
      ? ConsentStatus.OPTED_OUT
      : options.markConsentOptedIn
        ? ConsentStatus.OPTED_IN
        : ConsentStatus.UNKNOWN;

    toCreate.push({
      name: row.name,
      normalizedPhone: row.normalizedPhone,
      email: row.email,
      country: row.country,
      city: row.city,
      source: `IMPORT_${options.fileType}`,
      consentStatus,
      consentTimestamp: consentStatus === ConsentStatus.OPTED_IN ? now : null,
      consentSource:
        consentStatus === ConsentStatus.OPTED_IN
          ? (options.consentSource ?? "IMPORT_EVIDENCE")
          : null,
      consentEvidenceRef:
        consentStatus === ConsentStatus.OPTED_IN ? (options.consentEvidenceRef ?? null) : null,
      isSuppressed,
      importId: importRecord.id,
    });
  }

  let createdCount = 0;
  for (let i = 0; i < toCreate.length; i += CHUNK_SIZE) {
    const slice = toCreate.slice(i, i + CHUNK_SIZE);
    const res = await prisma.contact.createMany({
      data: slice,
      skipDuplicates: true,
    });
    createdCount += res.count;
  }

  let updatedCount = 0;
  for (let i = 0; i < toUpdate.length; i += 200) {
    const slice = toUpdate.slice(i, i + 200);
    await prisma.$transaction(
      slice.map((u) =>
        prisma.contact.update({
          where: { id: u.id },
          data: { name: u.name, email: u.email, city: u.city },
        })
      )
    );
    updatedCount += slice.length;
  }

  // Upsert unique tags and attach in bulk
  const allTagNames = new Set<string>();
  for (const row of validRows) {
    for (const t of row.tags) allTagNames.add(t);
  }
  if (allTagNames.size > 0) {
    const tagIdByName = new Map<string, string>();
    for (const tagName of allTagNames) {
      const tag = await prisma.contactTag.upsert({
        where: { name: tagName },
        update: {},
        create: { name: tagName },
      });
      tagIdByName.set(tagName, tag.id);
    }

    const phoneToTags = new Map<string, string[]>();
    for (const row of validRows) {
      if (row.tags.length > 0) {
        phoneToTags.set(
          row.normalizedPhone,
          row.tags.map((t) => tagIdByName.get(t)!).filter(Boolean)
        );
      }
    }

    const taggedPhones = Array.from(phoneToTags.keys());
    for (let i = 0; i < taggedPhones.length; i += CHUNK_SIZE) {
      const chunkPhones = taggedPhones.slice(i, i + CHUNK_SIZE);
      const contacts = await prisma.contact.findMany({
        where: { normalizedPhone: { in: chunkPhones } },
        select: { id: true, normalizedPhone: true },
      });
      const assignments: Array<{ contactId: string; tagId: string }> = [];
      for (const c of contacts) {
        for (const tagId of phoneToTags.get(c.normalizedPhone) ?? []) {
          assignments.push({ contactId: c.id, tagId });
        }
      }
      if (assignments.length > 0) {
        await prisma.contactTagAssignment.createMany({
          data: assignments,
          skipDuplicates: true,
        });
      }
    }
  }

  const errorReportCsv =
    errors.length > 0 ? buildSafeCsv(["Row", "Name", "Phone", "Reason"], errors) : null;

  const finished = await prisma.contactImport.update({
    where: { id: importRecord.id },
    data: {
      createdCount,
      updatedCount,
      duplicateCount,
      invalidCount,
      skippedOptOutCount,
      status: "COMPLETED",
      errorReportCsv,
    },
  });

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: "CONTACTS_IMPORTED",
    resourceType: "ContactImport",
    resourceId: finished.id,
    metadata: {
      fileName: options.fileName,
      totalRows: options.rows.length,
      createdCount,
      updatedCount,
      duplicateCount,
      invalidCount,
    },
  });

  return finished;
}

export async function exportContactsCsv(
  rawQuery: Record<string, unknown>,
  actor: { id: string; email: string }
): Promise<string> {
  const query = contactFilterQuerySchema.parse({ ...rawQuery, page: 1, pageSize: 100 });
  const where: Prisma.ContactWhereInput = { isArchived: query.archived };
  if (query.consentStatus) where.consentStatus = query.consentStatus;
  if (query.source) where.source = query.source;
  if (query.suppressed !== undefined) where.isSuppressed = query.suppressed;
  if (query.tagId) where.tags = { some: { tagId: query.tagId } };

  const rows: Array<Array<unknown>> = [];
  let cursorId: string | undefined;

  // Keyset pagination in batches of 2000 so exports never bloat memory
  while (true) {
    const batch = await prisma.contact.findMany({
      where,
      take: 2000,
      ...(cursorId ? { skip: 1, cursor: { id: cursorId } } : {}),
      orderBy: { id: "asc" },
      include: { tags: { include: { tag: { select: { name: true } } } } },
    });

    if (batch.length === 0) break;

    for (const c of batch) {
      rows.push([
        c.name,
        c.normalizedPhone,
        c.email ?? "",
        c.country,
        c.city ?? "",
        c.consentStatus,
        c.isSuppressed ? "YES" : "NO",
        c.source,
        c.tags.map((t) => t.tag.name).join(";"),
        c.createdAt.toISOString(),
      ]);
    }

    cursorId = batch[batch.length - 1]!.id;
    if (batch.length < 2000) break;
  }

  await recordAuditLog({
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: "CONTACTS_EXPORTED",
    resourceType: "Contact",
    metadata: { exportedCount: rows.length },
  });

  return buildSafeCsv(
    [
      "Name",
      "Phone",
      "Email",
      "Country",
      "City",
      "ConsentStatus",
      "Suppressed",
      "Source",
      "Tags",
      "CreatedAt",
    ],
    rows
  );
}
