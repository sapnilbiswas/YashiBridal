"use client";

import React, { useState } from "react";
import { Plus, Pencil, Archive, RotateCcw, Check } from "lucide-react";
import { buildCloudinaryUrl, slugify } from "@repo/utils";
import { ImageFieldInput, type MediaPickerOption } from "../forms/ImageFieldInput";
import { Badge, Button, Card, Input, Modal, PageHeader, Textarea } from "../ui";

interface CollectionRow {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl?: string | null;
  displayOrder: number;
  isFeatured: boolean;
  isActive: boolean;
  isArchived?: boolean;
  seoTitle?: string | null;
  seoDescription?: string | null;
  _count: { products: number };
  products?: Array<{ productId: string }>;
}

export function CollectionsManager({
  initialItems,
  productOptions = [],
  mediaOptions = [],
}: {
  initialItems: CollectionRow[];
  productOptions?: Array<{ id: string; name: string; slug: string }>;
  mediaOptions?: MediaPickerOption[];
}) {
  const [items, setItems] = useState<CollectionRow[]>(initialItems);
  const [showArchived, setShowArchived] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [displayOrder, setDisplayOrder] = useState("1");
  const [isFeatured, setIsFeatured] = useState(true);
  const [isActive, setIsActive] = useState(true);
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [productIds, setProductIds] = useState<string[]>([]);
  const [productSearch, setProductSearch] = useState("");

  const reload = async (archived = showArchived) => {
    const res = await fetch(`/api/collections${archived ? "?includeArchived=true" : ""}`);
    if (res.ok) {
      const json = (await res.json()) as { items: CollectionRow[] };
      setItems(json.items);
    }
  };

  const openCreate = () => {
    setEditingId(null);
    setName("");
    setSlug("");
    setDescription("");
    setImageUrl("");
    setDisplayOrder(String(items.length + 1));
    setIsFeatured(true);
    setIsActive(true);
    setSeoTitle("");
    setSeoDescription("");
    setProductIds([]);
    setProductSearch("");
    setModalOpen(true);
  };

  const openEdit = (col: CollectionRow) => {
    setEditingId(col.id);
    setName(col.name);
    setSlug(col.slug);
    setDescription(col.description ?? "");
    setImageUrl(col.imageUrl ?? "");
    setDisplayOrder(String(col.displayOrder ?? 0));
    setIsFeatured(col.isFeatured);
    setIsActive(col.isActive);
    setSeoTitle(col.seoTitle ?? "");
    setSeoDescription(col.seoDescription ?? "");
    setProductIds((col.products ?? []).map((p) => p.productId));
    setProductSearch("");
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const payload = {
        name,
        slug: slug || slugify(name),
        description,
        imageUrl: imageUrl.trim() || null,
        displayOrder: Number(displayOrder) || 0,
        isFeatured,
        isActive,
        seoTitle: seoTitle.trim() || null,
        seoDescription: seoDescription.trim() || null,
        productIds,
      };
      const res = await fetch(
        editingId ? `/api/collections/${editingId}` : "/api/collections",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message?: string } };
        setError(json.error?.message || "Failed to save collection");
        return;
      }
      setModalOpen(false);
      setNotice(
        editingId ? "Collection updated & storefront revalidated." : "Collection created."
      );
      await reload();
    } finally {
      setSaving(false);
    }
  };

  const toggleFeatured = async (col: CollectionRow) => {
    await fetch(`/api/collections/${col.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isFeatured: !col.isFeatured }),
    });
    await reload();
  };

  const toggleActive = async (col: CollectionRow) => {
    await fetch(`/api/collections/${col.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !col.isActive }),
    });
    await reload();
  };

  const handleArchive = async (col: CollectionRow) => {
    if (!window.confirm(`Archive collection "${col.name}"?`)) return;
    const res = await fetch(`/api/collections/${col.id}`, { method: "DELETE" });
    if (res.ok) {
      setNotice(`Archived "${col.name}".`);
      await reload();
    }
  };

  const handleRestore = async (col: CollectionRow) => {
    const res = await fetch(`/api/collections/${col.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isArchived: false, isActive: true }),
    });
    if (res.ok) {
      setNotice(`Restored "${col.name}".`);
      await reload();
    }
  };

  const filteredProducts = productOptions.filter((p) =>
    !productSearch.trim()
      ? true
      : p.name.toLowerCase().includes(productSearch.toLowerCase())
  );

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Catalogue"
        title={`Collections (${items.length})`}
        description="Curate seasonal capsules, hero slides, bento imagery, and assigned couture pieces."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(e) => {
                  setShowArchived(e.target.checked);
                  void reload(e.target.checked);
                }}
              />
              Show Archived
            </label>
            <Button type="button" onClick={openCreate}>
              <Plus className="w-4 h-4" /> Create Collection
            </Button>
          </div>
        }
      />

      {error ? (
        <div
          role="alert"
          className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 rounded-xl"
        >
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-xs text-emerald-900 dark:text-emerald-200 rounded-xl">
          {notice}
        </div>
      ) : null}

      <Card className="hidden md:block overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-[#0F1218] border-b border-slate-200 dark:border-[#232936] text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Collection</th>
                <th className="px-4 py-3">Slug</th>
                <th className="px-4 py-3">Products</th>
                <th className="px-4 py-3">Featured</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#232936]">
              {items.map((col) => (
                <tr key={col.id} className={col.isArchived ? "opacity-60" : ""}>
                  <td className="px-4 py-3 text-xs font-mono text-slate-500">{col.displayOrder}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-12 rounded bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700">
                        {col.imageUrl ? (
                          <img
                            src={buildCloudinaryUrl(col.imageUrl, 400, "4:5")}
                            alt={col.name}
                            className="w-full h-full object-cover"
                          />
                        ) : null}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 dark:text-white">{col.name}</p>
                        {col.description ? (
                          <p className="text-xs text-slate-500 line-clamp-1 max-w-xs">
                            {col.description}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-500 text-xs">/{col.slug}</td>
                  <td className="px-4 py-3 text-xs">{col._count.products}</td>
                  <td className="px-4 py-3">
                    <button type="button" onClick={() => void toggleFeatured(col)}>
                      <Badge variant={col.isFeatured ? "gold" : "neutral"}>
                        {col.isFeatured ? "Featured" : "Standard"}
                      </Badge>
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    {col.isArchived ? (
                      <Badge variant="neutral">Archived</Badge>
                    ) : (
                      <button type="button" onClick={() => void toggleActive(col)}>
                        <Badge variant={col.isActive ? "success" : "neutral"}>
                          {col.isActive ? "Active" : "Hidden"}
                        </Badge>
                      </button>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => openEdit(col)}
                        className="inline-flex items-center gap-1 text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                      >
                        <Pencil className="w-3.5 h-3.5" /> Edit
                      </button>
                      {col.isArchived ? (
                        <button
                          type="button"
                          onClick={() => void handleRestore(col)}
                          className="inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400 hover:underline"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Restore
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleArchive(col)}
                          className="inline-flex items-center gap-1 text-xs text-red-600 dark:text-red-400 hover:underline"
                        >
                          <Archive className="w-3.5 h-3.5" /> Archive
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
        {items.map((col) => (
          <Card key={col.id} className="p-3.5 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-14 rounded-lg bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700">
                {col.imageUrl ? (
                  <img
                    src={buildCloudinaryUrl(col.imageUrl, 400, "4:5")}
                    alt={col.name}
                    className="w-full h-full object-cover"
                  />
                ) : null}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold truncate">{col.name}</p>
                <p className="text-xs text-slate-500">
                  #{col.displayOrder} · {col._count.products} pieces
                </p>
                <div className="flex gap-1.5 mt-1">
                  {col.isFeatured ? <Badge variant="gold">Featured</Badge> : null}
                  <Badge variant={col.isArchived ? "neutral" : col.isActive ? "success" : "neutral"}>
                    {col.isArchived ? "Archived" : col.isActive ? "Active" : "Hidden"}
                  </Badge>
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-[#232936] text-xs">
              <button type="button" onClick={() => openEdit(col)} className="text-[#A67C52] font-medium">
                Edit Collection
              </button>
              {col.isArchived ? (
                <button type="button" onClick={() => void handleRestore(col)} className="text-emerald-600">
                  Restore
                </button>
              ) : (
                <button type="button" onClick={() => void handleArchive(col)} className="text-red-600">
                  Archive
                </button>
              )}
            </div>
          </Card>
        ))}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Collection" : "Create Collection"}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Collection Name *</label>
              <Input
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!editingId) setSlug(slugify(e.target.value));
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Slug *</label>
              <Input
                required
                value={slug}
                onChange={(e) => setSlug(slugify(e.target.value))}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Editorial Description</label>
            <Textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <ImageFieldInput
            label="Collection Cover Image (Hero Slides & Bento Grid)"
            value={imageUrl}
            onChange={setImageUrl}
            folder="yashibridal/collections"
            mediaOptions={mediaOptions}
          />

          <div className="flex flex-wrap items-center gap-5 pt-1">
            <div className="w-28">
              <label className="block text-xs font-medium mb-1">Display Order</label>
              <Input
                type="number"
                min={0}
                value={displayOrder}
                onChange={(e) => setDisplayOrder(e.target.value)}
              />
            </div>
            <label className="inline-flex items-center gap-2 text-xs sm:text-sm pt-4">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
              />
              Featured on Homepage
            </label>
            <label className="inline-flex items-center gap-2 text-xs sm:text-sm pt-4">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              Visible on Storefront
            </label>
          </div>

          {productOptions.length > 0 ? (
            <div className="border-t border-slate-100 dark:border-[#232936] pt-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold uppercase text-slate-600 dark:text-slate-300">
                  Assigned Couture Pieces ({productIds.length} selected)
                </label>
                <Input
                  type="search"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Filter products..."
                  className="w-full sm:w-48 h-8 text-xs"
                />
              </div>
              <div className="max-h-40 overflow-y-auto border border-slate-200 dark:border-[#232936] rounded-lg p-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5 bg-slate-50 dark:bg-[#0F1218]">
                {filteredProducts.map((p) => {
                  const checked = productIds.includes(p.id);
                  return (
                    <label
                      key={p.id}
                      className="flex items-center gap-2 text-xs px-2 py-1 rounded hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setProductIds((prev) =>
                            checked ? prev.filter((id) => id !== p.id) : [...prev, p.id]
                          )
                        }
                      />
                      <span className="truncate">{p.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-slate-100 dark:border-[#232936] pt-3">
            <div>
              <label className="block text-xs font-medium mb-1">SEO Title</label>
              <Input value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">SEO Description</label>
              <Input value={seoDescription} onChange={(e) => setSeoDescription(e.target.value)} />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              <Check className="w-4 h-4" />
              {saving ? "Saving..." : "Save Collection"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
