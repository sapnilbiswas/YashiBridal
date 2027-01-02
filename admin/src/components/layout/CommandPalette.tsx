"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  Package,
  Users,
  Megaphone,
  ArrowRight,
  Plus,
  Moon,
  Sun,
  RefreshCw,
  Clock,
  X,
} from "lucide-react";
import { useAdminTheme } from "../providers/ThemeProvider";
import { useAdminToast } from "../ui/Toast";

export interface CommandNavEntry {
  href: string;
  label: string;
  group: string;
}

interface SearchResults {
  products: Array<{ id: string; name: string; slug: string; isActive: boolean }>;
  contacts: Array<{
    id: string;
    name: string;
    normalizedPhone: string;
    consentStatus: string;
  }>;
  campaigns: Array<{
    id: string;
    name: string;
    status: string;
    eligibleCount: number;
  }>;
}

interface PaletteRow {
  id: string;
  group: string;
  title: string;
  subtitle?: string;
  kind: "nav" | "product" | "contact" | "campaign" | "action";
  onSelect: () => void;
}

const RECENT_KEY = "yb-admin-recent-commands";

export function CommandPalette({
  open,
  onClose,
  navEntries,
  canManageCatalog = true,
  canManageCampaigns = true,
  canManageStorefront = true,
}: {
  open: boolean;
  onClose: () => void;
  navEntries: CommandNavEntry[];
  canManageCatalog?: boolean;
  canManageCampaigns?: boolean;
  canManageStorefront?: boolean;
}) {
  const router = useRouter();
  const { theme, toggleTheme } = useAdminTheme();
  const { pushToast } = useAdminToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults>({
    products: [],
    contacts: [],
    campaigns: [],
  });
  const [searching, setSearching] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [recentLabels, setRecentLabels] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIndex(0);
    setResults({ products: [], contacts: [], campaigns: [] });
    try {
      const raw = window.localStorage.getItem(RECENT_KEY);
      if (raw) setRecentLabels(JSON.parse(raw) as string[]);
    } catch {
      // Ignore
    }
    const timer = setTimeout(() => inputRef.current?.focus(), 20);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults({ products: [], contacts: [], campaigns: [] });
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/command?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const json = (await res.json()) as SearchResults;
          setResults(json);
          setActiveIndex(0);
        }
      } catch {
        // Ignore aborted searches
      } finally {
        setSearching(false);
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, open]);

  const recordRecent = (label: string) => {
    try {
      const next = [label, ...recentLabels.filter((x) => x !== label)].slice(0, 4);
      setRecentLabels(next);
      window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  };

  const rows: PaletteRow[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list: PaletteRow[] = [];

    const quickActions: PaletteRow[] = [
      ...(canManageCatalog
        ? [
            {
              id: "act-new-product",
              group: "Quick Actions",
              title: "Create New Product",
              subtitle: "Open two-column product editor",
              kind: "action" as const,
              onSelect: () => {
                recordRecent("Create New Product");
                router.push("/products/new");
                onClose();
              },
            },
          ]
        : []),
      ...(canManageCampaigns
        ? [
            {
              id: "act-new-campaign",
              group: "Quick Actions",
              title: "New WhatsApp Campaign",
              subtitle: "Launch 7-step campaign wizard",
              kind: "action" as const,
              onSelect: () => {
                recordRecent("New WhatsApp Campaign");
                router.push("/campaigns/create");
                onClose();
              },
            },
          ]
        : []),
      {
        id: "act-toggle-theme",
        group: "Quick Actions",
        title: `Switch to ${theme === "dark" ? "Light" : "Dark"} Mode`,
        subtitle: "Persist dashboard theme preference",
        kind: "action",
        onSelect: () => {
          toggleTheme();
          onClose();
        },
      },
      ...(canManageStorefront
        ? [
            {
              id: "act-purge-cache",
              group: "Quick Actions",
              title: "Purge Storefront Cache",
              subtitle: "Revalidate homepage, categories & products",
              kind: "action" as const,
              onSelect: async () => {
                onClose();
                const res = await fetch("/api/settings/revalidate", { method: "POST" });
                pushToast(
                  res.ok ? "success" : "error",
                  res.ok ? "Storefront cache purged." : "Cache purge failed."
                );
              },
            },
          ]
        : []),
    ];

    for (const p of results.products) {
      list.push({
        id: `prod-${p.id}`,
        group: "Products",
        title: p.name,
        subtitle: `/${p.slug} · ${p.isActive ? "Active" : "Draft"}`,
        kind: "product",
        onSelect: () => {
          recordRecent(p.name);
          router.push(`/products/${p.id}`);
          onClose();
        },
      });
    }

    for (const c of results.contacts) {
      list.push({
        id: `contact-${c.id}`,
        group: "Contacts",
        title: c.name,
        subtitle: `${c.normalizedPhone} · ${c.consentStatus}`,
        kind: "contact",
        onSelect: () => {
          recordRecent(c.name);
          router.push(`/contacts?search=${encodeURIComponent(c.normalizedPhone)}`);
          onClose();
        },
      });
    }

    for (const camp of results.campaigns) {
      list.push({
        id: `camp-${camp.id}`,
        group: "Campaigns",
        title: camp.name,
        subtitle: `${camp.status} · ${camp.eligibleCount.toLocaleString("en-IN")} recipients`,
        kind: "campaign",
        onSelect: () => {
          recordRecent(camp.name);
          router.push(`/campaigns/${camp.id}`);
          onClose();
        },
      });
    }

    const matchingActions = quickActions.filter(
      (a) =>
        !q ||
        a.title.toLowerCase().includes(q) ||
        (a.subtitle?.toLowerCase().includes(q) ?? false)
    );
    list.push(...matchingActions);

    const matchingNav = navEntries
      .filter(
        (n) =>
          !q ||
          n.label.toLowerCase().includes(q) ||
          n.group.toLowerCase().includes(q)
      )
      .slice(0, q ? 8 : 10);

    for (const n of matchingNav) {
      list.push({
        id: `nav-${n.href}`,
        group: `Go to · ${n.group}`,
        title: n.label,
        subtitle: n.href,
        kind: "nav",
        onSelect: () => {
          recordRecent(n.label);
          router.push(n.href);
          onClose();
        },
      });
    }

    return list;
  }, [query, results, navEntries, theme, toggleTheme, router, onClose, pushToast]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (rows.length > 0 ? (prev + 1) % rows.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        rows.length > 0 ? (prev - 1 + rows.length) % rows.length : 0
      );
    } else if (e.key === "Enter" && rows[activeIndex]) {
      e.preventDefault();
      rows[activeIndex].onSelect();
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Global Command Palette"
      className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-[2px] flex items-start justify-center pt-[10vh] px-3 sm:px-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        onKeyDown={handleKeyDown}
        className="w-full max-w-2xl bg-white dark:bg-[#13161D] border border-slate-200 dark:border-[#232936] rounded-xl shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-200 dark:border-[#232936]">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products, contacts, campaigns, pages, or actions..."
            aria-label="Search command palette"
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          {searching ? (
            <span className="text-[11px] text-slate-400">Searching...</span>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {recentLabels.length > 0 && !query ? (
          <div className="px-4 py-2 border-b border-slate-100 dark:border-[#232936] bg-slate-50/60 dark:bg-[#0F1218] flex items-center gap-2 overflow-x-auto">
            <Clock className="w-3 h-3 text-slate-400 shrink-0" />
            <span className="text-[11px] text-slate-400 shrink-0">Recent:</span>
            {recentLabels.map((lbl) => (
              <button
                key={lbl}
                type="button"
                onClick={() => setQuery(lbl)}
                className="text-[11px] px-2 py-0.5 rounded bg-white dark:bg-[#1B2029] border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 shrink-0"
              >
                {lbl}
              </button>
            ))}
          </div>
        ) : null}

        <div className="max-h-[56vh] overflow-y-auto divide-y divide-slate-100 dark:divide-[#232936]/70">
          {rows.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No matching pages, products, contacts, or campaigns.
            </div>
          ) : (
            rows.map((row, idx) => {
              const selected = idx === activeIndex;
              return (
                <button
                  key={row.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={row.onSelect}
                  className={`w-full text-left px-4 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                    selected
                      ? "bg-[#F5EFE6] dark:bg-[#C8A074]/15 text-slate-900 dark:text-white"
                      : "hover:bg-slate-50 dark:hover:bg-slate-800/40 text-slate-700 dark:text-slate-200"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-7 h-7 rounded-md bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-300 shrink-0">
                      {row.kind === "product" ? (
                        <Package className="w-3.5 h-3.5" />
                      ) : row.kind === "contact" ? (
                        <Users className="w-3.5 h-3.5" />
                      ) : row.kind === "campaign" ? (
                        <Megaphone className="w-3.5 h-3.5" />
                      ) : row.id === "act-toggle-theme" ? (
                        theme === "dark" ? (
                          <Sun className="w-3.5 h-3.5" />
                        ) : (
                          <Moon className="w-3.5 h-3.5" />
                        )
                      ) : row.id === "act-purge-cache" ? (
                        <RefreshCw className="w-3.5 h-3.5" />
                      ) : row.kind === "action" ? (
                        <Plus className="w-3.5 h-3.5" />
                      ) : (
                        <ArrowRight className="w-3.5 h-3.5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-medium truncate">{row.title}</p>
                      {row.subtitle ? (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {row.subtitle}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <span className="text-[10px] uppercase tracking-wider text-slate-400 shrink-0 hidden sm:inline">
                    {row.group}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 bg-slate-50 dark:bg-[#0F1218] border-t border-slate-200 dark:border-[#232936] flex items-center justify-between text-[11px] text-slate-400">
          <span>Use ↑ ↓ arrows to navigate, Enter to select</span>
          <span>ESC to close</span>
        </div>
      </div>
    </div>
  );
}
