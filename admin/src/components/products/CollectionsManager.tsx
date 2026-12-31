"use client";

import React, { useState } from "react";
import { Plus, Pencil, Archive, RotateCcw, X, Check } from "lucide-react";
import { buildCloudinaryUrl, slugify } from "@repo/utils";
import { ImageFieldInput, type MediaPickerOption } from "../forms/ImageFieldInput";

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

  // Modal fields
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Collections ({items.length})</h1>
          <p className="text-sm text-slate-500">
            Curate seasonal capsules, hero slides, bento imagery, and assigned couture pieces.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 cursor-pointer">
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
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#2C1810] text-white text-sm font-medium rounded-lg"
          >
            <Plus className="w-4 h-4" /> Create Collection
          </button>
        </div>
      </div>

      {error ? (
        <div role="alert" className="p-3 bg-red-50 border border-red-200 text-xs text-red-700 rounded-lg">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 rounded-lg">
          {notice}
        </div>
      ) : null}

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b text-xs uppercase text-slate-500">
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
          <tbody className="divide-y divide-slate-100">
            {items.map((col) => (
              <tr key={col.id} className={col.isArchived ? "bg-slate-50 opacity-70" : ""}>
                <td className="px-4 py-3 text-xs font-mono text-slate-500">{col.displayOrder}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-12 rounded bg-slate-100 overflow-hidden shrink-0 border border-slate-200">
                      {col.imageUrl ? (
                        <img
                          src={buildCloudinaryUrl(col.imageUrl, 400, "4:5")}
                          alt={col.name}
                          className="w-full h-full object-cover"
                        />
                      ) : null}
                    </div>
                    <div>
                      <p className="font-medium text-slate-900">{col.name}</p>
                      {col.description ? (
                        <p className="text-xs text-slate-500 line-clamp-1 max-w-xs">
                          {col.description}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-500 text-xs">/{col.slug}</td>
                <td className="px-4 py-3">{col._count.products}</td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleFeatured(col)}
                    className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                      col.isFeatured
                        ? "bg-amber-50 text-amber-800 border border-amber-200"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {col.isFeatured ? "Featured" : "Standard"}
                  </button>
                </td>
                <td className="px-4 py-3">
                  {col.isArchived ? (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-200 text-slate-700">
                      Archived
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => toggleActive(col)}
                      className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        col.isActive
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {col.isActive ? "Active" : "Hidden"}
                    </button>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => openEdit(col)}
                      className="inline-flex items-center gap-1 text-xs text-slate-700 hover:text-slate-900"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </button>
                    {col.isArchived ? (
                      <button
                        type="button"
                        onClick={() => handleRestore(col)}
                        className="inline-flex items-center gap-1 text-xs text-emerald-700 hover:underline"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Restore
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleArchive(col)}
                        className="inline-flex items-center gap-1 text-xs text-red-700 hover:underline"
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

      {modalOpen ? (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSave}
            className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-lg font-semibold">
                {editingId ? "Edit Collection" : "Create Collection"}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} aria-label="Close modal">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Collection Name *</label>
                <input
                  required
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (!editingId) setSlug(slugify(e.target.value));
                  }}
                  className="w-full px-3 py-2 text-sm border rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Slug *</label>
                <input
                  required
                  value={slug}
                  onChange={(e) => setSlug(slugify(e.target.value))}
                  className="w-full px-3 py-2 text-sm border rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Editorial Description</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 text-sm border rounded-lg"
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
                <input
                  type="number"
                  min={0}
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(e.target.value)}
                  className="w-full px-3 py-2 text-sm border rounded-lg"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-sm pt-4">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                />
                Featured on Homepage
              </label>
              <label className="inline-flex items-center gap-2 text-sm pt-4">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                Visible on Storefront
              </label>
            </div>

            {productOptions.length > 0 ? (
              <div className="border-t pt-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold uppercase text-slate-600">
                    Assigned Couture Pieces ({productIds.length} selected)
                  </label>
                  <input
                    type="search"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Filter products..."
                    className="px-2.5 py-1 text-xs border rounded-lg w-48"
                  />
                </div>
                <div className="max-h-40 overflow-y-auto border border-slate-200 rounded-lg p-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5 bg-slate-50">
                  {filteredProducts.map((p) => {
                    const checked = productIds.includes(p.id);
                    return (
                      <label
                        key={p.id}
                        className="flex items-center gap-2 text-xs px-2 py-1 rounded hover:bg-white cursor-pointer"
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t pt-3">
              <div>
                <label className="block text-xs font-medium mb-1">SEO Title</label>
                <input
                  value={seoTitle}
                  onChange={(e) => setSeoTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs border rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">SEO Description</label>
                <input
                  value={seoDescription}
                  onChange={(e) => setSeoDescription(e.target.value)}
                  className="w-full px-3 py-2 text-xs border rounded-lg"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-sm border rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2 text-sm rounded-lg bg-[#2C1810] text-white disabled:opacity-50"
              >
                <Check className="w-4 h-4" />
                {saving ? "Saving..." : "Save Collection"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
