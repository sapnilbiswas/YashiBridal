"use client";

import React, { useState } from "react";
import { RefreshCw, Plus, CheckCircle2, Clock, AlertCircle } from "lucide-react";
import { Badge, Button, Card, CardContent, Input, PageHeader, Select, Textarea } from "../ui";

interface TemplateRow {
  id: string;
  name: string;
  language: string;
  category: "MARKETING" | "UTILITY" | "AUTHENTICATION";
  approvalStatus: string;
  headerType: string;
  headerText: string | null;
  bodyText: string;
  footerText: string | null;
  variables: string[];
  lastSyncedAt: string | null;
}

export function TemplatesManager({ initialTemplates }: { initialTemplates: TemplateRow[] }) {
  const [templates, setTemplates] = useState<TemplateRow[]>(initialTemplates);
  const [syncing, setSyncing] = useState(false);
  const [selectedId, setSelectedId] = useState<string>(initialTemplates[0]?.id ?? "");
  const [notice, setNotice] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [search, setSearch] = useState("");

  const [name, setName] = useState("");
  const [language, setLanguage] = useState("en");
  const [category, setCategory] = useState<"MARKETING" | "UTILITY">("MARKETING");
  const [headerText, setHeaderText] = useState("");
  const [bodyText, setBodyText] = useState(
    "Hello {{1}}, explore our curated collection {{2}} at Yashi Bridal."
  );
  const [footerText, setFooterText] = useState("Reply STOP to unsubscribe.");

  const filtered = templates.filter(
    (t) => !search.trim() || t.name.toLowerCase().includes(search.toLowerCase())
  );
  const selected = templates.find((t) => t.id === selectedId) ?? filtered[0] ?? templates[0];

  const handleSync = async () => {
    setSyncing(true);
    setNotice("");
    try {
      const res = await fetch("/api/templates/sync", { method: "POST" });
      if (res.ok) {
        const json = (await res.json()) as {
          isMock: boolean;
          count: number;
          templates: TemplateRow[];
        };
        setTemplates(json.templates);
        setNotice(
          json.isMock
            ? `Synchronized ${json.count} mock templates (live Meta credentials not configured).`
            : `Synchronized ${json.count} templates from Meta WhatsApp Business Account.`
        );
      }
    } finally {
      setSyncing(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice("");
    const res = await fetch("/api/templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        language,
        category,
        headerType: headerText.trim() ? "TEXT" : "NONE",
        headerText: headerText.trim() || null,
        bodyText,
        footerText: footerText.trim() || null,
      }),
    });
    if (!res.ok) {
      const err = (await res.json()) as { error?: { message?: string } };
      setNotice(err.error?.message || "Failed to create template draft");
      return;
    }
    const listRes = await fetch("/api/templates");
    if (listRes.ok) {
      const json = (await listRes.json()) as { items: TemplateRow[] };
      setTemplates(json.items);
    }
    setShowCreate(false);
    setName("");
    setNotice("Template draft recorded with PENDING approval status.");
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Marketing"
        title={`WhatsApp Message Templates (${templates.length})`}
        description="Synchronize Meta-approved templates and preview variable layouts before campaign launch."
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowCreate((v) => !v)}
            >
              <Plus className="w-3.5 h-3.5" /> New Draft
            </Button>
            <Button
              type="button"
              size="sm"
              loading={syncing}
              onClick={() => void handleSync()}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
              {syncing ? "Syncing..." : "Sync from Meta"}
            </Button>
          </>
        }
      />

      {notice ? (
        <div className="p-3 bg-slate-900 dark:bg-slate-800 text-white text-xs rounded-xl">
          {notice}
        </div>
      ) : null}

      {showCreate ? (
        <Card>
          <CardContent className="p-5">
            <form onSubmit={handleCreate} className="space-y-4">
              <h2 className="text-sm font-semibold">Create Template Draft</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="template_name_snake_case"
                />
                <Select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as typeof category)}
                >
                  <option value="MARKETING">MARKETING</option>
                  <option value="UTILITY">UTILITY</option>
                </Select>
                <Input
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  placeholder="en"
                />
              </div>
              <Input
                value={headerText}
                onChange={(e) => setHeaderText(e.target.value)}
                placeholder="Optional Header Text"
              />
              <Textarea
                required
                rows={3}
                value={bodyText}
                onChange={(e) => setBodyText(e.target.value)}
              />
              <Input
                value={footerText}
                onChange={(e) => setFooterText(e.target.value)}
                placeholder="Footer text (e.g. Reply STOP to opt out)"
              />
              <Button type="submit" size="sm">
                Save Draft
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <div className="max-w-sm">
        <Input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter templates..."
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7 divide-y divide-slate-100 dark:divide-[#232936] overflow-hidden">
          {filtered.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedId(t.id)}
              className={`w-full text-left p-4 flex items-center justify-between gap-3 transition-colors ${
                selected?.id === t.id
                  ? "bg-[#F5EFE6] dark:bg-[#C8A074]/15"
                  : "hover:bg-slate-50 dark:hover:bg-slate-800/40"
              }`}
            >
              <div className="min-w-0">
                <p className="font-mono text-xs sm:text-sm font-semibold truncate">{t.name}</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t.category} · {t.language} · {t.variables.length} variable(s)
                </p>
              </div>
              <Badge
                variant={
                  t.approvalStatus === "APPROVED"
                    ? "success"
                    : t.approvalStatus === "PENDING"
                    ? "warning"
                    : "danger"
                }
              >
                {t.approvalStatus === "APPROVED" ? (
                  <CheckCircle2 className="w-3 h-3" />
                ) : t.approvalStatus === "PENDING" ? (
                  <Clock className="w-3 h-3" />
                ) : (
                  <AlertCircle className="w-3 h-3" />
                )}
                {t.approvalStatus}
              </Badge>
            </button>
          ))}
        </Card>

        <div className="lg:col-span-5">
          {selected ? (
            <div className="bg-[#ECE5DD] dark:bg-[#0B141A] border border-slate-200 dark:border-[#232936] rounded-xl p-5 space-y-3">
              <p className="text-xs uppercase tracking-wider font-semibold text-slate-600 dark:text-slate-400">
                WhatsApp Message Preview
              </p>
              <div className="bg-white dark:bg-[#202C33] rounded-lg p-4 shadow-sm space-y-2 max-w-sm text-slate-900 dark:text-slate-100">
                {selected.headerType === "IMAGE" ? (
                  <div className="h-32 bg-[#F3EFE9] dark:bg-[#111B21] rounded flex items-center justify-center text-xs text-slate-500">
                    [Dynamic Header Image]
                  </div>
                ) : null}
                {selected.headerText ? (
                  <p className="text-sm font-semibold">{selected.headerText}</p>
                ) : null}
                <p className="text-sm whitespace-pre-line leading-relaxed">{selected.bodyText}</p>
                {selected.footerText ? (
                  <p className="text-[11px] text-slate-400 pt-1">{selected.footerText}</p>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
