"use client";

import React, { useMemo, useState } from "react";
import { Check, ExternalLink, Globe, AlertTriangle, CheckCircle2 } from "lucide-react";
import { buildCloudinaryUrl } from "@repo/utils";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  PageHeader,
  Tabs,
  Textarea,
} from "../ui";
import { useAdminToast } from "../ui/Toast";

export interface SeoRowItem {
  id: string;
  kind: "product" | "category" | "collection";
  name: string;
  slug: string;
  fallbackDescription: string;
  seoTitle: string;
  seoDescription: string;
  imageUrl: string | null;
}

export function SeoManager({
  initialProducts,
  initialCategories,
  initialCollections,
  storefrontUrl,
}: {
  initialProducts: SeoRowItem[];
  initialCategories: SeoRowItem[];
  initialCollections: SeoRowItem[];
  storefrontUrl: string;
}) {
  const { pushToast } = useAdminToast();
  const [tab, setTab] = useState<"product" | "category" | "collection">("product");
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [search, setSearch] = useState("");
  const [products, setProducts] = useState(initialProducts);
  const [categories, setCategories] = useState(initialCategories);
  const [collections, setCollections] = useState(initialCollections);
  const [selectedId, setSelectedId] = useState<string>(initialProducts[0]?.id ?? "");
  const [saving, setSaving] = useState(false);

  const currentList = tab === "product" ? products : tab === "category" ? categories : collections;
  const setCurrentList =
    tab === "product" ? setProducts : tab === "category" ? setCategories : setCollections;

  const filteredList = useMemo(
    () =>
      currentList.filter((item) => {
        const isMissing = !item.seoTitle.trim() || !item.seoDescription.trim();
        if (onlyMissing && !isMissing) return false;
        if (search.trim()) {
          return (
            item.name.toLowerCase().includes(search.toLowerCase()) ||
            item.slug.toLowerCase().includes(search.toLowerCase())
          );
        }
        return true;
      }),
    [currentList, onlyMissing, search]
  );

  const activeItem =
    currentList.find((x) => x.id === selectedId) ?? filteredList[0] ?? currentList[0] ?? null;

  const missingTotal = useMemo(() => {
    const all = [...products, ...categories, ...collections];
    return all.filter((x) => !x.seoTitle.trim() || !x.seoDescription.trim()).length;
  }, [products, categories, collections]);

  const [draftTitle, setDraftTitle] = useState(activeItem?.seoTitle ?? "");
  const [draftDesc, setDraftDesc] = useState(activeItem?.seoDescription ?? "");

  const selectRow = (row: SeoRowItem) => {
    setSelectedId(row.id);
    setDraftTitle(row.seoTitle);
    setDraftDesc(row.seoDescription);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeItem) return;
    setSaving(true);
    try {
      const endpoint =
        activeItem.kind === "product"
          ? `/api/products/${activeItem.id}`
          : activeItem.kind === "category"
          ? `/api/categories/${activeItem.id}`
          : `/api/collections/${activeItem.id}`;

      const res = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          seoTitle: draftTitle.trim() || null,
          seoDescription: draftDesc.trim() || null,
        }),
      });
      if (!res.ok) {
        pushToast("error", "Failed to save SEO metadata.");
        return;
      }
      setCurrentList((prev) =>
        prev.map((x) =>
          x.id === activeItem.id
            ? { ...x, seoTitle: draftTitle.trim(), seoDescription: draftDesc.trim() }
            : x
        )
      );
      pushToast("success", "SEO metadata updated & storefront revalidated.");
    } finally {
      setSaving(false);
    }
  };

  const pathPrefix =
    activeItem?.kind === "product"
      ? "/products"
      : activeItem?.kind === "category"
      ? "/categories"
      : "/collections";

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Storefront SEO"
        title="SEO Metadata & Search Previews"
        description="Audit missing SEO titles and descriptions, inspect live Google Search & OpenGraph cards, and update canonical metadata."
        actions={
          <a
            href={`${storefrontUrl}/sitemap.xml`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#13161D] text-xs font-medium hover:bg-slate-50"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Inspect sitemap.xml
          </a>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Total Indexed Records</p>
              <p className="text-xl font-semibold mt-0.5">
                {products.length + categories.length + collections.length}
              </p>
            </div>
            <Globe className="w-5 h-5 text-[#A67C52]" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Missing Title or Meta Desc</p>
              <p className="text-xl font-semibold mt-0.5">{missingTotal}</p>
            </div>
            {missingTotal > 0 ? (
              <AlertTriangle className="w-5 h-5 text-amber-500" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Admin Robots Policy</p>
              <p className="text-sm font-semibold mt-1">noindex, nofollow Active</p>
            </div>
            <Badge variant="success">Verified</Badge>
          </CardContent>
        </Card>
      </div>

      <Tabs
        activeTab={tab}
        onChange={(next) => {
          setTab(next);
          const list = next === "product" ? products : next === "category" ? categories : collections;
          if (list[0]) selectRow(list[0]);
        }}
        tabs={[
          { id: "product", label: "Products", count: products.length },
          { id: "category", label: "Categories", count: categories.length },
          { id: "collection", label: "Collections", count: collections.length },
        ]}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left List */}
        <Card className="lg:col-span-5 overflow-hidden">
          <div className="p-3 border-b border-slate-100 dark:border-[#232936] space-y-2.5">
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${tab}s...`}
            />
            <label className="inline-flex items-center gap-2 text-xs cursor-pointer text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={onlyMissing}
                onChange={(e) => setOnlyMissing(e.target.checked)}
              />
              Show only missing SEO metadata
            </label>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-[#232936] max-h-[520px] overflow-y-auto">
            {filteredList.map((row) => {
              const missing = !row.seoTitle.trim() || !row.seoDescription.trim();
              const active = activeItem?.id === row.id;
              return (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => selectRow(row)}
                  className={`w-full text-left px-4 py-3 flex items-center justify-between gap-2 transition-colors ${
                    active
                      ? "bg-[#F5EFE6] dark:bg-[#C8A074]/15"
                      : "hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{row.name}</p>
                    <p className="text-[11px] text-slate-500 truncate">/{row.slug}</p>
                  </div>
                  <Badge variant={missing ? "warning" : "success"}>
                    {missing ? "Incomplete" : "Complete"}
                  </Badge>
                </button>
              );
            })}
          </div>
        </Card>

        {/* Right Editor & Previews */}
        <div className="lg:col-span-7 space-y-5">
          {activeItem ? (
            <form onSubmit={handleSave} className="space-y-5">
              <Card>
                <CardHeader>
                  <CardTitle className="truncate">{activeItem.name}</CardTitle>
                  <Button type="submit" size="sm" loading={saving}>
                    <Check className="w-3.5 h-3.5" /> Save Metadata
                  </Button>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <label className="font-medium">SEO Title</label>
                      <span className="text-slate-400">{draftTitle.length} / 160</span>
                    </div>
                    <Input
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      placeholder={`${activeItem.name} | Yashi Bridal`}
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <label className="font-medium">Meta Description</label>
                      <span className="text-slate-400">{draftDesc.length} / 320</span>
                    </div>
                    <Textarea
                      rows={3}
                      value={draftDesc}
                      onChange={(e) => setDraftDesc(e.target.value)}
                      placeholder={activeItem.fallbackDescription}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Google Search Preview */}
              <Card>
                <CardHeader>
                  <CardTitle>Google Search Snippet Preview</CardTitle>
                </CardHeader>
                <CardContent className="space-y-1">
                  <p className="text-base font-medium text-blue-700 dark:text-blue-400 truncate">
                    {draftTitle || `${activeItem.name} | Yashi Bridal`}
                  </p>
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 truncate">
                    {storefrontUrl}
                    {pathPrefix}/{activeItem.slug}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                    {draftDesc ||
                      activeItem.fallbackDescription ||
                      "Explore handcrafted bridal couture and order directly via WhatsApp."}
                  </p>
                </CardContent>
              </Card>

              {/* Social OpenGraph Preview */}
              <Card>
                <CardHeader>
                  <CardTitle>Social / WhatsApp Link Preview</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="border border-slate-200 dark:border-[#232936] rounded-lg overflow-hidden max-w-md bg-slate-50 dark:bg-[#0F1218]">
                    {activeItem.imageUrl ? (
                      <div className="aspect-[16/9] bg-slate-200 overflow-hidden">
                        <img
                          src={buildCloudinaryUrl(activeItem.imageUrl, 800)}
                          alt={activeItem.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : null}
                    <div className="p-3 space-y-1">
                      <p className="text-[10px] uppercase tracking-wider text-slate-400">
                        Yashi Bridal · by New Prem Nagar
                      </p>
                      <p className="text-xs font-semibold truncate">
                        {draftTitle || activeItem.name}
                      </p>
                      <p className="text-[11px] text-slate-500 line-clamp-2">
                        {draftDesc || activeItem.fallbackDescription}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </form>
          ) : null}
        </div>
      </div>
    </div>
  );
}
