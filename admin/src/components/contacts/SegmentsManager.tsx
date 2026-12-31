"use client";

import React, { useState } from "react";
import { Pencil, Plus, Trash2, Users } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, PageHeader } from "../ui";
import { useAdminToast } from "../ui/Toast";

interface SegmentRow {
  id: string;
  name: string;
  description: string;
  rules: Record<string, unknown>;
  matchingCount: number;
}

interface TagOption {
  id: string;
  name: string;
}

export function SegmentsManager({
  initialSegments,
  tags,
}: {
  initialSegments: SegmentRow[];
  tags: TagOption[];
}) {
  const { pushToast } = useAdminToast();
  const [segments, setSegments] = useState<SegmentRow[]>(initialSegments);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [source, setSource] = useState("");
  const [city, setCity] = useState("");
  const [excludeSuppressed, setExcludeSuppressed] = useState(true);
  const [previewCount, setPreviewCount] = useState<{
    totalCount: number;
    optedInEligibleCount: number;
  } | null>(null);

  const buildRules = () => ({
    consentStatuses: ["OPTED_IN"],
    excludeSuppressed,
    ...(selectedTags.length > 0 ? { tagIds: selectedTags } : {}),
    ...(source.trim() ? { sources: [source.trim()] } : {}),
    ...(city.trim() ? { cities: [city.trim()] } : {}),
  });

  const reloadSegments = async () => {
    const listRes = await fetch("/api/segments");
    if (listRes.ok) {
      const json = (await listRes.json()) as { items: SegmentRow[] };
      setSegments(json.items);
    }
  };

  const handlePreview = async () => {
    const res = await fetch("/api/segments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ previewOnly: true, rules: buildRules() }),
    });
    if (res.ok) {
      setPreviewCount(await res.json());
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setDescription("");
    setSelectedTags([]);
    setSource("");
    setCity("");
    setExcludeSuppressed(true);
    setPreviewCount(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(editingId ? `/api/segments/${editingId}` : "/api/segments", {
      method: editingId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        description,
        rules: buildRules(),
      }),
    });
    if (res.ok) {
      pushToast("success", editingId ? "Segment updated." : "Segment created.");
      resetForm();
      await reloadSegments();
    } else {
      pushToast("error", "Failed to save segment.");
    }
  };

  const handleEdit = (seg: SegmentRow) => {
    const rules = (seg.rules ?? {}) as {
      tagIds?: string[];
      sources?: string[];
      cities?: string[];
      excludeSuppressed?: boolean;
    };
    setEditingId(seg.id);
    setName(seg.name);
    setDescription(seg.description);
    setSelectedTags(rules.tagIds ?? []);
    setSource((rules.sources ?? [])[0] ?? "");
    setCity((rules.cities ?? [])[0] ?? "");
    setExcludeSuppressed(rules.excludeSuppressed !== false);
    setPreviewCount(null);
  };

  const handleDelete = async (seg: SegmentRow) => {
    if (!window.confirm(`Delete segment "${seg.name}"?`)) return;
    const res = await fetch(`/api/segments/${seg.id}`, { method: "DELETE" });
    if (res.ok) {
      pushToast("success", "Segment deleted.");
      if (editingId === seg.id) resetForm();
      await reloadSegments();
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Marketing"
        title={`Contact Segments (${segments.length})`}
        description="Build dynamic audience segments evaluated server-side without loading 12,000 IDs into the browser."
      />

      <Card>
        <CardHeader>
          <CardTitle>{editingId ? "Edit Dynamic Segment" : "Create Dynamic Segment"}</CardTitle>
          {editingId ? (
            <Button type="button" size="sm" variant="ghost" onClick={resetForm}>
              Cancel Edit
            </Button>
          ) : null}
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Segment Name (e.g. Jaipur Bridal VIP)"
              />
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Internal description"
              />
              <Input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Filter by City (optional)"
              />
              <Input
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder="Filter by Source (e.g. WEBSITE_SUBSCRIPTION)"
              />
            </div>

            {tags.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {tags.map((t) => {
                  const active = selectedTags.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() =>
                        setSelectedTags((prev) =>
                          active ? prev.filter((id) => id !== t.id) : [...prev, t.id]
                        )
                      }
                      className={`px-3 py-1 rounded-full text-xs border transition-colors ${
                        active
                          ? "bg-[#2C1810] dark:bg-[#C8A074] text-white dark:text-[#0B0D11] border-transparent font-medium"
                          : "bg-slate-50 dark:bg-[#0F1218] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                      }`}
                    >
                      {t.name}
                    </button>
                  );
                })}
              </div>
            ) : null}

            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={excludeSuppressed}
                onChange={(e) => setExcludeSuppressed(e.target.checked)}
              />
              Automatically exclude opted-out and suppressed numbers
            </label>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Button type="button" variant="outline" size="sm" onClick={() => void handlePreview()}>
                Calculate Server Count
              </Button>
              <Button type="submit" size="sm">
                <Plus className="w-3.5 h-3.5" /> {editingId ? "Update Segment" : "Save Segment"}
              </Button>
              {previewCount ? (
                <Badge variant="gold">
                  {previewCount.optedInEligibleCount.toLocaleString("en-IN")} opted-in eligible (
                  {previewCount.totalCount.toLocaleString("en-IN")} total)
                </Badge>
              ) : null}
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {segments.map((seg) => (
          <Card key={seg.id} className="p-5 flex flex-col justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-semibold text-sm text-slate-900 dark:text-white">{seg.name}</h3>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleEdit(seg)}
                    aria-label={`Edit ${seg.name}`}
                    className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(seg)}
                    aria-label={`Delete ${seg.name}`}
                    className="p-1 text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {seg.description || "Dynamic server-side audience"}
              </p>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-[#232936] text-xs">
              <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium">
                <Users className="w-3.5 h-3.5 text-[#A67C52]" />
                {seg.matchingCount.toLocaleString("en-IN")} eligible
              </span>
              <span className="font-mono text-[11px] text-slate-400">Dynamic</span>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
