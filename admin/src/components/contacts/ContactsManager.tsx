"use client";

import React, { useState } from "react";
import { Upload, Download, Plus, Tag, Ban, CheckCircle2, Eye, Trash2 } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Drawer,
  Input,
  Modal,
  PageHeader,
  Pagination,
  Select,
} from "../ui";
import { useAdminToast } from "../ui/Toast";

interface ContactRow {
  id: string;
  name: string;
  normalizedPhone: string;
  email: string | null;
  country: string;
  city: string | null;
  source: string;
  consentStatus: "UNKNOWN" | "OPTED_IN" | "OPTED_OUT";
  isSuppressed: boolean;
  tags: Array<{ tag: { id: string; name: string } }>;
}

interface ContactDetail extends ContactRow {
  consentTimestamp?: string | null;
  consentSource?: string | null;
  consentEvidenceRef?: string | null;
  consentEvents?: Array<{
    id: string;
    previousState: string;
    newState: string;
    source: string;
    evidenceRef: string | null;
    createdAt: string;
  }>;
}

interface TagOption {
  id: string;
  name: string;
  _count: { assignments: number };
}

export function ContactsManager({
  initialContacts,
  initialTotal,
  tags,
}: {
  initialContacts: ContactRow[];
  initialTotal: number;
  tags: TagOption[];
}) {
  const { pushToast } = useAdminToast();
  const [contacts, setContacts] = useState<ContactRow[]>(initialContacts);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [consentFilter, setConsentFilter] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkTagName, setBulkTagName] = useState("");

  // Add Contact modal
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newCity, setNewCity] = useState("");
  const [newConsent, setNewConsent] = useState<"UNKNOWN" | "OPTED_IN" | "OPTED_OUT">("UNKNOWN");
  const [newEvidence, setNewEvidence] = useState("");

  // Contact Detail Drawer
  const [drawerContact, setDrawerContact] = useState<ContactDetail | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editCity, setEditCity] = useState("");
  const [savingDrawer, setSavingDrawer] = useState(false);

  // Import modal
  const [importOpen, setImportOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [nameCol, setNameCol] = useState("name");
  const [phoneCol, setPhoneCol] = useState("phone");
  const [emailCol, setEmailCol] = useState("email");
  const [tagsCol, setTagsCol] = useState("tags");
  const [duplicateStrategy, setDuplicateStrategy] = useState<"SKIP" | "UPDATE_NON_CONSENT">(
    "SKIP"
  );
  const [markOptedIn, setMarkOptedIn] = useState(false);
  const [consentEvidenceRef, setConsentEvidenceRef] = useState("");
  const [importing, setImporting] = useState(false);
  const [importSummary, setImportSummary] = useState<{
    id: string;
    totalRows: number;
    createdCount: number;
    updatedCount: number;
    duplicateCount: number;
    invalidCount: number;
    skippedOptOutCount: number;
    errorReportCsv?: string | null;
  } | null>(null);

  const fetchContacts = async (
    nextPage = page,
    q = search,
    c = consentFilter,
    t = tagFilter
  ) => {
    const params = new URLSearchParams({
      page: String(nextPage),
      pageSize: "25",
    });
    if (q) params.set("search", q);
    if (c) params.set("consentStatus", c);
    if (t) params.set("tagId", t);
    const res = await fetch(`/api/contacts?${params.toString()}`);
    if (res.ok) {
      const json = (await res.json()) as { items: ContactRow[]; total: number; page: number };
      setContacts(json.items);
      setTotal(json.total);
      setPage(json.page);
    }
  };

  const openContactDrawer = async (id: string) => {
    const res = await fetch(`/api/contacts/${id}`);
    if (res.ok) {
      const { item } = (await res.json()) as { item: ContactDetail };
      setDrawerContact(item);
      setEditName(item.name);
      setEditEmail(item.email ?? "");
      setEditCity(item.city ?? "");
    }
  };

  const handleSaveDrawer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!drawerContact) return;
    setSavingDrawer(true);
    try {
      const res = await fetch(`/api/contacts/${drawerContact.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editName,
          email: editEmail || null,
          city: editCity || null,
        }),
      });
      if (res.ok) {
        pushToast("success", "Contact updated.");
        await fetchContacts();
        await openContactDrawer(drawerContact.id);
      }
    } finally {
      setSavingDrawer(false);
    }
  };

  const handleArchiveContact = async (id: string) => {
    if (!window.confirm("Archive this contact?")) return;
    const res = await fetch(`/api/contacts/${id}`, { method: "DELETE" });
    if (res.ok) {
      setDrawerContact(null);
      pushToast("success", "Contact archived.");
      await fetchContacts();
    }
  };

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newName,
        phone: newPhone,
        city: newCity || null,
        consentStatus: newConsent,
        consentSource: newConsent === "OPTED_IN" ? "ADMIN_MANUAL" : null,
        consentEvidenceRef: newEvidence || null,
      }),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: { message?: string } };
      pushToast("error", err.error?.message || "Failed to create contact");
      return;
    }
    setAddOpen(false);
    setNewName("");
    setNewPhone("");
    setNewCity("");
    setNewEvidence("");
    pushToast("success", "Contact saved.");
    await fetchContacts(1);
  };

  const handleBulkTag = async () => {
    if (selectedIds.length === 0 || !bulkTagName.trim()) return;
    const res = await fetch("/api/contacts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contactIds: selectedIds, tagName: bulkTagName }),
    });
    if (res.ok) {
      setBulkTagName("");
      setSelectedIds([]);
      await fetchContacts();
      pushToast("success", "Assigned tag to selected contacts.");
    }
  };

  const handleToggleConsent = async (
    contact: ContactRow,
    nextStatus: "OPTED_IN" | "OPTED_OUT"
  ) => {
    const res = await fetch(`/api/contacts/${contact.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        consentStatus: nextStatus,
        consentSource: "ADMIN_REVIEW",
        consentEvidenceRef: `admin-${Date.now()}`,
      }),
    });
    if (res.ok) {
      pushToast("success", `Consent updated to ${nextStatus}.`);
      await fetchContacts();
      if (drawerContact?.id === contact.id) {
        await openContactDrawer(contact.id);
      }
    }
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importFile) return;
    setImporting(true);
    setImportSummary(null);
    try {
      const fd = new FormData();
      fd.append("file", importFile);
      fd.append("duplicateStrategy", duplicateStrategy);
      fd.append("markOptedIn", String(markOptedIn));
      fd.append("consentSource", markOptedIn ? "ADMIN_CSV_IMPORT" : "");
      fd.append("consentEvidenceRef", consentEvidenceRef);
      fd.append("nameCol", nameCol);
      fd.append("phoneCol", phoneCol);
      fd.append("emailCol", emailCol);
      fd.append("tagsCol", tagsCol);

      const res = await fetch("/api/contacts/import", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        pushToast("error", json.error?.message || "Import failed");
        return;
      }
      setImportSummary(json.summary);
      await fetchContacts(1);
    } finally {
      setImporting(false);
    }
  };

  const downloadSampleCsv = () => {
    const sample =
      "name,phone,email,city,tags\nAnanya Mehra,+919811122334,ananya@example.com,Jaipur,VIP;Bridal 2026\n";
    const blob = new Blob([sample], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "yashi-bridal-contacts-sample.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalPages = Math.max(1, Math.ceil(total / 25));

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Marketing"
        title={`Contacts Directory (${total.toLocaleString("en-IN")})`}
        description="Manage WhatsApp marketing consent, contact tags, and bulk 12,000+ CSV/XLSX imports."
        actions={
          <>
            <a
              href="/api/contacts/export?consentStatus=OPTED_IN"
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#13161D] text-xs font-medium hover:bg-slate-50"
            >
              <Download className="w-3.5 h-3.5" /> Export Opted-In
            </a>
            <Button type="button" variant="outline" size="md" onClick={() => setImportOpen(true)}>
              <Upload className="w-3.5 h-3.5" /> Bulk Import
            </Button>
            <Button type="button" size="md" onClick={() => setAddOpen(true)}>
              <Plus className="w-3.5 h-3.5" /> Add Contact
            </Button>
          </>
        }
      />

      <Card>
        <div className="p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-1 min-w-0">
            <Input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                void fetchContacts(1, e.target.value, consentFilter, tagFilter);
              }}
              placeholder="Search name, +91 phone, email, city..."
            />
            <Select
              value={consentFilter}
              onChange={(e) => {
                setConsentFilter(e.target.value);
                void fetchContacts(1, search, e.target.value, tagFilter);
              }}
              aria-label="Filter by consent"
            >
              <option value="">All Consent States</option>
              <option value="OPTED_IN">Opted-In</option>
              <option value="OPTED_OUT">Opted-Out</option>
              <option value="UNKNOWN">Unknown</option>
            </Select>
            <Select
              value={tagFilter}
              onChange={(e) => {
                setTagFilter(e.target.value);
                void fetchContacts(1, search, consentFilter, e.target.value);
              }}
              aria-label="Filter by tag"
            >
              <option value="">All Tags</option>
              {tags.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t._count.assignments})
                </option>
              ))}
            </Select>
          </div>

          {selectedIds.length > 0 ? (
            <div className="flex items-center gap-2">
              <Input
                value={bulkTagName}
                onChange={(e) => setBulkTagName(e.target.value)}
                placeholder="Tag selected..."
                className="w-36 h-8 text-xs"
              />
              <Button type="button" size="sm" onClick={() => void handleBulkTag()}>
                <Tag className="w-3 h-3" /> Apply ({selectedIds.length})
              </Button>
            </div>
          ) : null}
        </div>
      </Card>

      {/* Desktop & Tablet Table */}
      <Card className="hidden md:block overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-[#0F1218] border-b border-slate-200 dark:border-[#232936] text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-3 py-3 w-8">
                  <input
                    type="checkbox"
                    aria-label="Select all contacts on page"
                    checked={contacts.length > 0 && selectedIds.length === contacts.length}
                    onChange={(e) =>
                      setSelectedIds(e.target.checked ? contacts.map((c) => c.id) : [])
                    }
                  />
                </th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Phone (E.164)</th>
                <th className="px-4 py-3">City / Source</th>
                <th className="px-4 py-3">Consent</th>
                <th className="px-4 py-3">Tags</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#232936]">
              {contacts.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                  <td className="px-3 py-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(c.id)}
                      onChange={(e) =>
                        setSelectedIds((prev) =>
                          e.target.checked ? [...prev, c.id] : prev.filter((id) => id !== c.id)
                        )
                      }
                    />
                  </td>
                  <td className="px-4 py-3 font-medium">
                    <button
                      type="button"
                      onClick={() => void openContactDrawer(c.id)}
                      className="text-left hover:text-[#A67C52]"
                    >
                      {c.name}
                    </button>
                    {c.email ? <p className="text-xs text-slate-500 font-normal">{c.email}</p> : null}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{c.normalizedPhone}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {c.city || "—"} · {c.source}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        c.consentStatus === "OPTED_IN" && !c.isSuppressed
                          ? "success"
                          : c.consentStatus === "OPTED_OUT" || c.isSuppressed
                          ? "danger"
                          : "neutral"
                      }
                    >
                      {c.isSuppressed ? "SUPPRESSED" : c.consentStatus}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {c.tags.map((t) => (
                        <Badge key={t.tag.id} variant="neutral">
                          {t.tag.name}
                        </Badge>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => void openContactDrawer(c.id)}
                        className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-slate-900"
                      >
                        <Eye className="w-3.5 h-3.5" /> Details
                      </button>
                      {c.consentStatus !== "OPTED_OUT" ? (
                        <button
                          type="button"
                          onClick={() => void handleToggleConsent(c, "OPTED_OUT")}
                          className="inline-flex items-center gap-1 text-red-600 hover:underline"
                        >
                          <Ban className="w-3.5 h-3.5" /> Opt-Out
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleToggleConsent(c, "OPTED_IN")}
                          className="inline-flex items-center gap-1 text-emerald-600 hover:underline"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Opt-In
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Mobile Cards (< md) */}
      <div className="md:hidden space-y-3">
        {contacts.map((c) => (
          <Card key={c.id} className="p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{c.name}</p>
                <p className="text-xs font-mono text-slate-500">{c.normalizedPhone}</p>
              </div>
              <Badge
                variant={
                  c.consentStatus === "OPTED_IN" && !c.isSuppressed
                    ? "success"
                    : c.consentStatus === "OPTED_OUT" || c.isSuppressed
                    ? "danger"
                    : "neutral"
                }
              >
                {c.isSuppressed ? "SUPPRESSED" : c.consentStatus}
              </Badge>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-[#232936] text-xs">
              <button
                type="button"
                onClick={() => void openContactDrawer(c.id)}
                className="text-[#A67C52] font-medium"
              >
                Inspect &amp; Consent History
              </button>
              <button
                type="button"
                onClick={() =>
                  void handleToggleConsent(c, c.consentStatus !== "OPTED_OUT" ? "OPTED_OUT" : "OPTED_IN")
                }
                className={c.consentStatus !== "OPTED_OUT" ? "text-red-600" : "text-emerald-600"}
              >
                {c.consentStatus !== "OPTED_OUT" ? "Opt-Out" : "Re-Opt-In"}
              </button>
            </div>
          </Card>
        ))}
      </div>

      <Pagination
        page={page}
        totalPages={totalPages}
        totalItems={total}
        onPageChange={(next) => void fetchContacts(next)}
      />

      {/* Contact Details & Consent History Drawer */}
      <Drawer
        open={Boolean(drawerContact)}
        onClose={() => setDrawerContact(null)}
        title={drawerContact?.name ?? "Contact Details"}
        description={drawerContact?.normalizedPhone}
      >
        {drawerContact ? (
          <div className="space-y-6">
            <form onSubmit={handleSaveDrawer} className="space-y-3">
              <div>
                <label className="block text-xs font-medium mb-1">Full Name</label>
                <Input required value={editName} onChange={(e) => setEditName(e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Email</label>
                <Input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">City</label>
                <Input value={editCity} onChange={(e) => setEditCity(e.target.value)} />
              </div>
              <div className="flex flex-wrap justify-between gap-2 pt-1">
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  onClick={() => void handleArchiveContact(drawerContact.id)}
                >
                  <Trash2 className="w-3.5 h-3.5" /> Archive
                </Button>
                <Button type="submit" size="sm" loading={savingDrawer}>
                  Save Changes
                </Button>
              </div>
            </form>

            <div className="border-t border-slate-100 dark:border-[#232936] pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Consent Audit History
                </h3>
                <Badge
                  variant={
                    drawerContact.consentStatus === "OPTED_IN"
                      ? "success"
                      : drawerContact.consentStatus === "OPTED_OUT"
                      ? "danger"
                      : "neutral"
                  }
                >
                  {drawerContact.consentStatus}
                </Badge>
              </div>

              {drawerContact.consentEvents && drawerContact.consentEvents.length > 0 ? (
                <ul className="space-y-2 text-xs">
                  {drawerContact.consentEvents.map((ev) => (
                    <li
                      key={ev.id}
                      className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#0F1218] border border-slate-200 dark:border-[#232936]"
                    >
                      <p className="font-medium">
                        {ev.previousState} → {ev.newState}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Source: {ev.source}
                        {ev.evidenceRef ? ` · Ref: ${ev.evidenceRef}` : ""}
                      </p>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {ev.createdAt.slice(0, 16).replace("T", " ")}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-500">No consent transitions recorded yet.</p>
              )}
            </div>
          </div>
        ) : null}
      </Drawer>

      {/* Add Contact Modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Contact" maxWidth="max-w-md">
        <form onSubmit={handleAddContact} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Full Name *</label>
            <Input required value={newName} onChange={(e) => setNewName(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Phone (India +91 supported) *</label>
            <Input
              required
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="+9198XXXXXXXX"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">City</label>
            <Input value={newCity} onChange={(e) => setNewCity(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Consent Status</label>
            <Select
              value={newConsent}
              onChange={(e) => setNewConsent(e.target.value as typeof newConsent)}
            >
              <option value="UNKNOWN">Unknown (Not eligible for marketing)</option>
              <option value="OPTED_IN">Opted-In (With evidence)</option>
              <option value="OPTED_OUT">Opted-Out</option>
            </Select>
          </div>
          {newConsent === "OPTED_IN" ? (
            <div>
              <label className="block text-xs font-medium mb-1">Consent Evidence Reference</label>
              <Input
                value={newEvidence}
                onChange={(e) => setNewEvidence(e.target.value)}
                placeholder="Exhibition card #124"
              />
            </div>
          ) : null}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm">
              Save Contact
            </Button>
          </div>
        </form>
      </Modal>

      {/* Bulk CSV/XLSX Import Modal */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Bulk Contact Import (CSV / XLSX · 12,000+ Ready)"
      >
        <form onSubmit={handleImportSubmit} className="space-y-4">
          <div className="flex items-center justify-between bg-slate-50 dark:bg-[#0F1218] p-3 rounded-lg text-xs">
            <span>Need a formatted sample template?</span>
            <button
              type="button"
              onClick={downloadSampleCsv}
              className="text-[#A67C52] font-medium underline"
            >
              Download Sample CSV
            </button>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Select CSV or XLSX File *</label>
            <input
              type="file"
              accept=".csv,.xlsx"
              required
              onChange={(e) => setImportFile(e.target.files?.[0] ?? null)}
              className="w-full text-xs border border-slate-200 dark:border-slate-700 p-2 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div>
              <label className="block text-[11px] font-medium mb-1">Name Col</label>
              <Input value={nameCol} onChange={(e) => setNameCol(e.target.value)} className="h-8 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">Phone Col</label>
              <Input value={phoneCol} onChange={(e) => setPhoneCol(e.target.value)} className="h-8 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">Email Col</label>
              <Input value={emailCol} onChange={(e) => setEmailCol(e.target.value)} className="h-8 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">Tags Col</label>
              <Input value={tagsCol} onChange={(e) => setTagsCol(e.target.value)} className="h-8 text-xs" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Duplicate Handling</label>
            <Select
              value={duplicateStrategy}
              onChange={(e) => setDuplicateStrategy(e.target.value as typeof duplicateStrategy)}
            >
              <option value="SKIP">Skip Existing Contacts</option>
              <option value="UPDATE_NON_CONSENT">
                Update Name/Email/City Only (Never Overwrites Opt-Out)
              </option>
            </Select>
          </div>

          <div className="border-t border-slate-100 dark:border-[#232936] pt-3 space-y-2">
            <label className="flex items-start gap-2 text-xs">
              <input
                type="checkbox"
                checked={markOptedIn}
                onChange={(e) => setMarkOptedIn(e.target.checked)}
              />
              <span>
                Imported contacts have documented WhatsApp marketing consent (without this,
                contacts import as <strong>UNKNOWN</strong> and are excluded from broadcasts).
              </span>
            </label>
            {markOptedIn ? (
              <Input
                required
                value={consentEvidenceRef}
                onChange={(e) => setConsentEvidenceRef(e.target.value)}
                placeholder="Consent Evidence Reference (e.g. Storefront Opt-In Batch 2026)"
              />
            ) : null}
          </div>

          {importSummary ? (
            <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 rounded-lg p-3 text-xs space-y-1">
              <p className="font-semibold text-emerald-900 dark:text-emerald-200">Import Completed</p>
              <p>
                Total: {importSummary.totalRows} · Created: {importSummary.createdCount} ·
                Updated: {importSummary.updatedCount} · Duplicates: {importSummary.duplicateCount} ·
                Invalid: {importSummary.invalidCount} · Opt-Out Preserved:{" "}
                {importSummary.skippedOptOutCount}
              </p>
              {importSummary.errorReportCsv ? (
                <a
                  href={`/api/contacts/import/${importSummary.id}?download=errors`}
                  className="inline-block text-red-700 underline font-medium pt-1"
                >
                  Download Invalid/Duplicate Error Report CSV
                </a>
              ) : null}
            </div>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setImportOpen(false)}>
              Close
            </Button>
            <Button type="submit" size="sm" loading={importing}>
              {importing ? "Importing Batches..." : "Run Import"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
