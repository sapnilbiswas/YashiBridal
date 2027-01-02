"use client";

import React, { useState } from "react";
import {
  Activity,
  Database,
  Palette,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { AdminSearchOverview, SearchRelevanceHitDebug } from "@repo/types";
import { BRIDAL_COLOR_FAMILIES, formatINR, slugify } from "@repo/utils";

interface ColorRow {
  id: string;
  shadeName: string;
  slug: string;
  colorFamily: string;
  hexPrimary: string;
  hexSecondary: string | null;
  isDualTone: boolean;
  isMetallic: boolean;
  isMulticolour: boolean;
  paletteTone: string;
  aliases: string[];
  displayOrder: number;
  isActive: boolean;
}

interface SynonymRow {
  id: string;
  groupKey: string;
  label: string;
  terms: string[];
  ruleType: string;
  boostWeight: number;
  isActive: boolean;
  notes: string;
}

export function SearchManager({
  initialOverview,
  initialColors,
  initialSynonyms,
  defaultTab = "health",
  colorsOnly = false,
}: {
  initialOverview: AdminSearchOverview;
  initialColors: ColorRow[];
  initialSynonyms: SynonymRow[];
  defaultTab?: "health" | "colors" | "synonyms" | "tester";
  colorsOnly?: boolean;
}) {
  const [tab, setTab] = useState<"health" | "colors" | "synonyms" | "tester">(
    colorsOnly ? "colors" : defaultTab
  );
  const [overview, setOverview] = useState<AdminSearchOverview>(initialOverview);
  const [colors, setColors] = useState<ColorRow[]>(initialColors);
  const [synonyms, setSynonyms] = useState<SynonymRow[]>(initialSynonyms);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Colour form state
  const [shadeName, setShadeName] = useState("");
  const [colorFamily, setColorFamily] = useState<string>(BRIDAL_COLOR_FAMILIES[0]);
  const [hexPrimary, setHexPrimary] = useState("#9E1B24");
  const [hexSecondary, setHexSecondary] = useState("");
  const [isDualTone, setIsDualTone] = useState(false);
  const [isMetallic, setIsMetallic] = useState(false);
  const [isMulticolour, setIsMulticolour] = useState(false);
  const [paletteTone, setPaletteTone] = useState("Jewel-Tone");
  const [aliasesCsv, setAliasesCsv] = useState("");

  // Synonym form state
  const [synLabel, setSynLabel] = useState("");
  const [synKey, setSynKey] = useState("");
  const [synTermsCsv, setSynTermsCsv] = useState("");
  const [synRuleType, setSynRuleType] = useState<"EQUIVALENT" | "RELATED_WEIGHTED">("EQUIVALENT");
  const [synWeight, setSynWeight] = useState("1.0");
  const [synNotes, setSynNotes] = useState("");

  // Relevance tester state
  const [debugQuery, setDebugQuery] = useState("royal maroon velvet bridal lehenga");
  const [debugResult, setDebugResult] = useState<{
    query: string;
    engine: string;
    latencyMs: number;
    didYouMean: string | null;
    totalHits: number;
    parsedIntent: {
      highlights: Array<{ label: string; type: string; hex?: string }>;
      minPricePaise?: number;
      maxPricePaise?: number;
    };
    hits: SearchRelevanceHitDebug[];
  } | null>(null);

  const showToast = (type: "ok" | "err", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const reloadAll = async () => {
    if (colorsOnly) {
      const res = await fetch("/api/search/colors");
      if (res.ok) {
        const json = (await res.json()) as { items?: ColorRow[] };
        if (json.items) setColors(json.items);
      }
      return;
    }
    const res = await fetch("/api/search/overview");
    if (res.ok) {
      const json = (await res.json()) as {
        overview: AdminSearchOverview;
        colors: ColorRow[];
        synonyms: SynonymRow[];
      };
      setOverview(json.overview);
      setColors(json.colors);
      setSynonyms(json.synonyms);
    }
  };

  const triggerReindex = async (action: "rebuild" | "retry_failed") => {
    setBusy(true);
    try {
      const res = await fetch("/api/search/reindex", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast("err", json.error?.message || "Reindex failed");
      } else if (action === "retry_failed") {
        showToast(
          "ok",
          `Retried jobs: ${json.result.succeeded} succeeded, ${json.result.failed} failed`
        );
      } else {
        showToast(
          "ok",
          `Synced ${json.result.indexedCount} products via ${json.result.engine}`
        );
      }
      await reloadAll();
    } finally {
      setBusy(false);
    }
  };

  const handleSaveColor = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/search/colors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shadeName,
          colorFamily,
          hexPrimary,
          hexSecondary: hexSecondary.trim() || null,
          isDualTone,
          isMetallic,
          isMulticolour,
          paletteTone,
          aliases: aliasesCsv
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        showToast("err", err.error?.message || "Failed to save colour");
        return;
      }
      setShadeName("");
      setAliasesCsv("");
      setHexSecondary("");
      setIsDualTone(false);
      showToast("ok", "Saved shade definition");
      await reloadAll();
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteColor = async (id: string) => {
    const res = await fetch(`/api/search/colors?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      showToast("ok", "Deleted colour definition");
      await reloadAll();
    }
  };

  const handleSaveSynonym = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/search/synonyms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groupKey: synKey || slugify(synLabel),
          label: synLabel,
          terms: synTermsCsv
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          ruleType: synRuleType,
          boostWeight: Number(synWeight) || 1.0,
          notes: synNotes,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        showToast("err", err.error?.message || "Failed to save synonym rule");
        return;
      }
      setSynLabel("");
      setSynKey("");
      setSynTermsCsv("");
      setSynNotes("");
      showToast("ok", "Saved synonym rule");
      await reloadAll();
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteSynonym = async (id: string) => {
    const res = await fetch(`/api/search/synonyms?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      showToast("ok", "Deleted synonym rule");
      await reloadAll();
    }
  };

  const runDebugQuery = async (q = debugQuery) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/search/debug?q=${encodeURIComponent(q)}`);
      if (res.ok) {
        setDebugResult(await res.json());
      }
    } finally {
      setBusy(false);
    }
  };

  const { engineState, analytics, recentJobs } = overview;

  return (
    <div className="space-y-6 [&_.bg-white]:dark:bg-[#13161D] [&_.border-slate-200]:dark:border-[#232936] [&_.text-slate-900]:dark:text-white [&_.text-slate-800]:dark:text-slate-200 [&_.text-slate-700]:dark:text-slate-300 [&_input]:dark:bg-[#0F1218] [&_input]:dark:border-slate-700 [&_input]:dark:text-slate-100 [&_select]:dark:bg-[#0F1218] [&_select]:dark:border-slate-700 [&_select]:dark:text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            {colorsOnly ? "Bridal Colours & Exotic Shades" : "Search & Bridal Discovery Engine"}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {colorsOnly
              ? "Manage standardised colour families, exotic bridal shade names, and hex swatches."
              : "Manage Elasticsearch alias sync, PostgreSQL pg_trgm fallback health, exotic shade swatches, synonyms, and search conversion analytics."}
          </p>
        </div>

        {!colorsOnly ? (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => triggerReindex("retry_failed")}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-slate-300 bg-white rounded-lg text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Retry Failed ({engineState.failedJobs})
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => triggerReindex("rebuild")}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#2C1810] text-white rounded-lg hover:opacity-90 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${busy ? "animate-spin" : ""}`} />
              Rebuild Search Index
            </button>
          </div>
        ) : null}
      </div>

      {toast ? (
        <div
          className={`px-4 py-3 rounded-lg border text-sm ${
            toast.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          {toast.text}
        </div>
      ) : null}

      {/* Tabs */}
      {!colorsOnly ? (
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
          {[
            { id: "health", label: "Index Health & Analytics", icon: Activity },
            { id: "colors", label: `Colour Swatches (${colors.length})`, icon: Palette },
            { id: "synonyms", label: `Synonym Rules (${synonyms.length})`, icon: Database },
            { id: "tester", label: "Relevance Tester", icon: Sparkles },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg transition-colors ${
                  active
                    ? "bg-[#2C1810] text-white"
                    : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      ) : null}

      {tab === "health" ? (
        <div className="space-y-6">
          {/* Status Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
              <p className="text-xs uppercase tracking-wider text-slate-500">Active Engine</p>
              <p className="text-lg font-semibold text-slate-900">
                {engineState.activeEngine === "elasticsearch"
                  ? "Elasticsearch Primary"
                  : "PostgreSQL pg_trgm Fallback"}
              </p>
              <p className="text-xs text-slate-500">
                Status:{" "}
                <span className="font-medium text-slate-800">{engineState.lastStatus}</span>
                {engineState.lastQueryLatencyMs !== null
                  ? ` · ${engineState.lastQueryLatencyMs}ms`
                  : ""}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
              <p className="text-xs uppercase tracking-wider text-slate-500">
                Indexed vs Active Products
              </p>
              <p className="text-lg font-semibold text-slate-900">
                {engineState.indexedDocCount} / {engineState.dbActiveProductCount}
              </p>
              <p className="text-xs text-slate-500 truncate">
                Alias: {engineState.aliasName}
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
              <p className="text-xs uppercase tracking-wider text-slate-500">
                Search Click-Through (30d)
              </p>
              <p className="text-lg font-semibold text-slate-900">
                {analytics.searchToProductClickRate}%
              </p>
              <p className="text-xs text-slate-500">
                {analytics.totalSearches} total searches · {analytics.zeroResultCount} zero-hit
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
              <p className="text-xs uppercase tracking-wider text-slate-500">
                Search-to-WhatsApp Rate
              </p>
              <p className="text-lg font-semibold text-slate-900">
                {analytics.searchToWhatsAppRate}%
              </p>
              <p className="text-xs text-slate-500">
                Sync failures: {engineState.failedJobs} · Pending: {engineState.pendingJobs}
              </p>
            </div>
          </div>

          {engineState.lastError ? (
            <div className="bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3 rounded-xl text-xs">
              <strong>Engine Notice:</strong> {engineState.lastError}
            </div>
          ) : null}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-semibold text-slate-900">Most Searched Terms</h2>
              {analytics.topSearches.length === 0 ? (
                <p className="text-xs text-slate-500">No search events recorded yet.</p>
              ) : (
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-slate-500 border-b">
                      <th className="py-2">Query</th>
                      <th className="py-2 text-right">Searches</th>
                      <th className="py-2 text-right">Avg Results</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.topSearches.map((row) => (
                      <tr key={row.query} className="border-b last:border-0">
                        <td className="py-2 font-medium text-slate-800">{row.query}</td>
                        <td className="py-2 text-right">{row.count}</td>
                        <td className="py-2 text-right">{row.avgResults}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Zero-Result Searches (Opportunity Gaps)
              </h2>
              {analytics.zeroResultSearches.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No zero-result search queries recorded in the last 30 days.
                </p>
              ) : (
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-slate-500 border-b">
                      <th className="py-2">Query</th>
                      <th className="py-2 text-right">Count</th>
                      <th className="py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.zeroResultSearches.map((row) => (
                      <tr key={row.query} className="border-b last:border-0">
                        <td className="py-2 font-medium text-slate-800">{row.query}</td>
                        <td className="py-2 text-right text-red-700">{row.count}</td>
                        <td className="py-2 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setTab("synonyms");
                              setSynLabel(row.query);
                              setSynTermsCsv(row.query);
                            }}
                            className="text-[#A67C52] hover:underline"
                          >
                            Add Synonym
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Recent Index Synchronization Queue Jobs
            </h2>
            {recentJobs.length === 0 ? (
              <p className="text-xs text-slate-500">No sync jobs queued yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-slate-500 border-b">
                      <th className="py-2">Entity</th>
                      <th className="py-2">Op</th>
                      <th className="py-2">Status</th>
                      <th className="py-2">Attempts</th>
                      <th className="py-2">Last Error</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentJobs.map((j) => (
                      <tr key={j.id} className="border-b last:border-0">
                        <td className="py-2 font-mono text-[11px]">
                          {j.entityType}:{j.entityId.slice(0, 12)}
                        </td>
                        <td className="py-2">{j.operation}</td>
                        <td className="py-2">{j.status}</td>
                        <td className="py-2">{j.attemptCount}</td>
                        <td className="py-2 text-red-700 truncate max-w-xs">
                          {j.lastError ?? "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : null}

      {tab === "colors" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveColor}
            className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-3 h-fit"
          >
            <h2 className="text-sm font-semibold text-slate-900">
              Add / Update Shade Swatch
            </h2>
            <div>
              <label className="block text-xs font-medium mb-1">Exotic Shade Name *</label>
              <input
                required
                value={shadeName}
                onChange={(e) => setShadeName(e.target.value)}
                placeholder="e.g. Sindoori Crimson"
                className="w-full px-3 py-2 text-xs border rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Colour Family *</label>
              <select
                value={colorFamily}
                onChange={(e) => setColorFamily(e.target.value)}
                className="w-full px-3 py-2 text-xs border rounded-lg"
              >
                {BRIDAL_COLOR_FAMILIES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Primary Hex *</label>
                <input
                  required
                  value={hexPrimary}
                  onChange={(e) => setHexPrimary(e.target.value)}
                  className="w-full px-3 py-2 text-xs border rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Secondary Hex</label>
                <input
                  value={hexSecondary}
                  onChange={(e) => setHexSecondary(e.target.value)}
                  placeholder="#C7A35B"
                  className="w-full px-3 py-2 text-xs border rounded-lg font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Palette Tone</label>
              <select
                value={paletteTone}
                onChange={(e) => setPaletteTone(e.target.value)}
                className="w-full px-3 py-2 text-xs border rounded-lg"
              >
                {["Jewel-Tone", "Pastel", "Metallic", "Earthy", "Neutral"].map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Search Aliases (comma separated)
              </label>
              <input
                value={aliasesCsv}
                onChange={(e) => setAliasesCsv(e.target.value)}
                placeholder="sindoor red, bridal crimson"
                className="w-full px-3 py-2 text-xs border rounded-lg"
              />
            </div>
            <div className="flex flex-wrap gap-4 text-xs pt-1">
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={isDualTone}
                  onChange={(e) => setIsDualTone(e.target.checked)}
                />
                Dual-Tone
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={isMetallic}
                  onChange={(e) => setIsMetallic(e.target.checked)}
                />
                Metallic
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={isMulticolour}
                  onChange={(e) => setIsMulticolour(e.target.checked)}
                />
                Multicolour
              </label>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2 text-xs font-medium bg-[#2C1810] text-white rounded-lg"
            >
              Save Shade Definition
            </button>
          </form>

          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-slate-500 border-b">
                  <th className="py-2">Swatch &amp; Shade</th>
                  <th className="py-2">Family</th>
                  <th className="py-2">Tone</th>
                  <th className="py-2">Aliases</th>
                  <th className="py-2 text-right">Remove</th>
                </tr>
              </thead>
              <tbody>
                {colors.map((c) => (
                  <tr key={c.id} className="border-b last:border-0">
                    <td className="py-2 flex items-center gap-2">
                      <span
                        className="w-4 h-4 rounded-full border border-slate-300 shrink-0"
                        style={{
                          background:
                            c.isDualTone && c.hexSecondary
                              ? `linear-gradient(135deg, ${c.hexPrimary} 50%, ${c.hexSecondary} 50%)`
                              : c.hexPrimary,
                        }}
                      />
                      <span className="font-medium text-slate-900">{c.shadeName}</span>
                    </td>
                    <td className="py-2 text-slate-600">{c.colorFamily}</td>
                    <td className="py-2 text-slate-600">{c.paletteTone}</td>
                    <td className="py-2 text-slate-500 truncate max-w-xs">
                      {c.aliases.join(", ")}
                    </td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteColor(c.id)}
                        aria-label={`Delete ${c.shadeName}`}
                        className="p-1 text-slate-400 hover:text-red-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {tab === "synonyms" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveSynonym}
            className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-3 h-fit"
          >
            <h2 className="text-sm font-semibold text-slate-900">
              Add / Update Synonym Group
            </h2>
            <div>
              <label className="block text-xs font-medium mb-1">Label *</label>
              <input
                required
                value={synLabel}
                onChange={(e) => {
                  setSynLabel(e.target.value);
                  if (!synKey) setSynKey(slugify(e.target.value));
                }}
                placeholder="e.g. Lehenga Variations"
                className="w-full px-3 py-2 text-xs border rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Group Key *</label>
              <input
                required
                value={synKey}
                onChange={(e) => setSynKey(slugify(e.target.value))}
                placeholder="garment-lehenga"
                className="w-full px-3 py-2 text-xs border rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Terms (comma separated, min 2) *
              </label>
              <input
                required
                value={synTermsCsv}
                onChange={(e) => setSynTermsCsv(e.target.value)}
                placeholder="lehenga, lehnga, lehanga, lengha"
                className="w-full px-3 py-2 text-xs border rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Rule Type</label>
                <select
                  value={synRuleType}
                  onChange={(e) =>
                    setSynRuleType(e.target.value as "EQUIVALENT" | "RELATED_WEIGHTED")
                  }
                  className="w-full px-3 py-2 text-xs border rounded-lg"
                >
                  <option value="EQUIVALENT">Equivalent (1.0x)</option>
                  <option value="RELATED_WEIGHTED">Weighted Shade Cluster</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Boost Weight</label>
                <input
                  type="number"
                  step="0.05"
                  min="0.1"
                  max="2.0"
                  value={synWeight}
                  onChange={(e) => setSynWeight(e.target.value)}
                  className="w-full px-3 py-2 text-xs border rounded-lg"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2 text-xs font-medium bg-[#2C1810] text-white rounded-lg"
            >
              Save Synonym Rule
            </button>
          </form>

          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-slate-500 border-b">
                  <th className="py-2">Group</th>
                  <th className="py-2">Type</th>
                  <th className="py-2">Weight</th>
                  <th className="py-2">Terms</th>
                  <th className="py-2 text-right">Remove</th>
                </tr>
              </thead>
              <tbody>
                {synonyms.map((s) => (
                  <tr key={s.id} className="border-b last:border-0">
                    <td className="py-2 font-medium text-slate-900">{s.label}</td>
                    <td className="py-2 text-slate-600">{s.ruleType}</td>
                    <td className="py-2">{s.boostWeight}</td>
                    <td className="py-2 text-slate-600">{s.terms.join(", ")}</td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteSynonym(s.id)}
                        aria-label={`Delete ${s.label}`}
                        className="p-1 text-slate-400 hover:text-red-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {tab === "tester" ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="space-y-2">
            <h2 className="text-sm font-semibold text-slate-900">
              Live Relevance &amp; NLP Query Tester
            </h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runDebugQuery();
              }}
              className="flex gap-2"
            >
              <input
                value={debugQuery}
                onChange={(e) => setDebugQuery(e.target.value)}
                placeholder="Enter test query (e.g. emerald green silk under 50000)..."
                className="flex-1 px-3 py-2 text-sm border rounded-lg"
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#2C1810] text-white rounded-lg"
              >
                <Search className="w-3.5 h-3.5" />
                Run Query
              </button>
            </form>
            <div className="flex flex-wrap gap-2 pt-1">
              {[
                "royal maroon velvet bridal lehenga",
                "emerald green silk under 50000",
                "champagne gold reception outfit",
                "heavy zardozi wedding dupatta",
                "lehnga in jari zardosi",
              ].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => {
                    setDebugQuery(sample);
                    runDebugQuery(sample);
                  }}
                  className="px-2.5 py-1 text-xs bg-slate-100 hover:bg-slate-200 rounded text-slate-700"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>

          {debugResult ? (
            <div className="space-y-4 border-t pt-4">
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                <span>
                  Engine: <strong>{debugResult.engine}</strong>
                </span>
                <span>
                  Latency: <strong>{debugResult.latencyMs} ms</strong>
                </span>
                <span>
                  Total Hits: <strong>{debugResult.totalHits}</strong>
                </span>
                {debugResult.didYouMean ? (
                  <span>
                    Spelling Hint: <strong>{debugResult.didYouMean}</strong>
                  </span>
                ) : null}
              </div>

              {debugResult.parsedIntent.highlights.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 text-xs">
                  {debugResult.parsedIntent.highlights.map((h) => (
                    <span
                      key={`${h.type}-${h.label}`}
                      className="px-2.5 py-1 bg-[#FAF5EE] border border-[#E7E1D8] rounded text-[#2C1810]"
                    >
                      {h.type}: {h.label}
                    </span>
                  ))}
                </div>
              ) : null}

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-slate-500 border-b">
                      <th className="py-2 pr-3">#</th>
                      <th className="py-2 pr-4">Product</th>
                      <th className="py-2 pr-4">Shade</th>
                      <th className="py-2 pr-4 whitespace-nowrap">Price</th>
                      <th className="py-2 pr-4 whitespace-nowrap">Score</th>
                      <th className="py-2">Matched Signals</th>
                    </tr>
                  </thead>
                  <tbody>
                    {debugResult.hits.map((h, i) => (
                      <tr key={h.productId} className="border-b last:border-0">
                        <td className="py-2.5 pr-3 text-slate-400">{i + 1}</td>
                        <td className="py-2.5 pr-4 font-medium text-slate-900">{h.name}</td>
                        <td className="py-2.5 pr-4 text-slate-600">{h.primaryShade ?? "—"}</td>
                        <td className="py-2.5 pr-4 whitespace-nowrap">{formatINR(h.basePricePaise)}</td>
                        <td className="py-2.5 pr-4 font-mono whitespace-nowrap">{h.score}</td>
                        <td className="py-2.5 text-slate-500">{h.matchedFields.join(", ")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
