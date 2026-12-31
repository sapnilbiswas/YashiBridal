"use client";

import React, { useState } from "react";
import { Plus, Archive, Pencil, RotateCcw, X, Check } from "lucide-react";
import { buildCloudinaryUrl, slugify } from "@repo/utils";
import { ImageFieldInput, type MediaPickerOption } from "../forms/ImageFieldInput";

interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl?: string | null;
  displayOrder: number;
  isActive: boolean;
  isArchived?: boolean;
  seoTitle?: string | null;
  seoDescription?: string | null;
  _count: { products: number };
}

export function CategoriesManager({
  initialItems,
  mediaOptions = [],
}: {
  initialItems: CategoryRow[];
  mediaOptions?: MediaPickerOption[];
}) {
  const [items, setItems] = useState<CategoryRow[]>(initialItems);
  const [showArchived, setShowArchived] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Modal fields
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [displayOrder, setDisplayOrder] = useState("1");
  const [isActive, setIsActive] = useState(true);
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");

  const reload = async (archived = showArchived) => {
    const res = await fetch(`/api/categories${archived ? "?includeArchived=true" : ""}`);
    if (res.ok) {
      const json = (await res.json()) as { items: CategoryRow[] };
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
    setIsActive(true);
    setSeoTitle("");
    setSeoDescription("");
    setModalOpen(true);
  };

  const openEdit = (cat: CategoryRow) => {
    setEditingId(cat.id);
    setName(cat.name);
    setSlug(cat.slug);
    setDescription(cat.description ?? "");
    setImageUrl(cat.imageUrl ?? "");
    setDisplayOrder(String(cat.displayOrder ?? 0));
    setIsActive(cat.isActive);
    setSeoTitle(cat.seoTitle ?? "");
    setSeoDescription(cat.seoDescription ?? "");
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setSaving(true);
    try {
      const payload = {
        name,
        slug: slug || slugify(name),
        description,
        imageUrl: imageUrl.trim() || null,
        displayOrder: Number(displayOrder) || 0,
        isActive,
        seoTitle: seoTitle.trim() || null,
        seoDescription: seoDescription.trim() || null,
      };
      const res = await fetch(
        editingId ? `/api/categories/${editingId}` : "/api/categories",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message?: string } };
        setError(json.error?.message || "Failed to save category");
        return;
      }
      setModalOpen(false);
      setNotice(editingId ? "Category updated & storefront revalidated." : "Category created.");
      await reload();
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (cat: CategoryRow) => {
    setError("");
    const res = await fetch(`/api/categories/${cat.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !cat.isActive }),
    });
    if (res.ok) await reload();
  };

  const handleArchive = async (cat: CategoryRow) => {
    setError("");
    if (!window.confirm(`Archive category "${cat.name}"?`)) return;
    const res = await fetch(`/api/categories/${cat.id}`, { method: "DELETE" });
    if (!res.ok) {
      const json = (await res.json()) as { error?: { message?: string } };
      setError(json.error?.message || "Cannot archive category");
      return;
    }
    setNotice(`Archived "${cat.name}".`);
    await reload();
  };

  const handleRestore = async (cat: CategoryRow) => {
    setError("");
    const res = await fetch(`/api/categories/${cat.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isArchived: false, isActive: true }),
    });
    if (res.ok) {
      setNotice(`Restored "${cat.name}".`);
      await reload();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Categories ({items.length})</h1>
          <p className="text-sm text-slate-500">
            Manage category thumbnails, display order, SEO metadata, and storefront visibility.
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
            <Plus className="w-4 h-4" /> Add Category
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
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Slug</th>
              <th className="px-4 py-3">Products</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((cat) => (
              <tr key={cat.id} className={cat.isArchived ? "bg-slate-50 opacity-70" : ""}>
                <td className="px-4 py-3 text-xs font-mono text-slate-500">{cat.displayOrder}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-slate-100 overflow-hidden shrink-0 border border-slate-200">
                      {cat.imageUrl ? (
                        <img
                          src={buildCloudinaryUrl(cat.imageUrl, 400, "1:1")}
                          alt={cat.name}
                          className="w-full h-full object-cover"
                        />
                      ) : null}
                    </div>
                    <div>
                      <p className="font-medium text-slate-900">{cat.name}</p>
                      {cat.description ? (
                        <p className="text-xs text-slate-500 line-clamp-1 max-w-xs">
                          {cat.description}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-500 text-xs">/{cat.slug}</td>
                <td className="px-4 py-3">{cat._count.products}</td>
                <td className="px-4 py-3">
                  {cat.isArchived ? (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-200 text-slate-700">
                      Archived
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => toggleActive(cat)}
                      className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        cat.isActive
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-slate-100 text-slate-600 border border-slate-200"
                      }`}
                    >
                      {cat.isActive ? "Active" : "Hidden"}
                    </button>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => openEdit(cat)}
                      className="inline-flex items-center gap-1 text-xs text-slate-700 hover:text-slate-900"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </button>
                    {cat.isArchived ? (
                      <button
                        type="button"
                        onClick={() => handleRestore(cat)}
                        className="inline-flex items-center gap-1 text-xs text-emerald-700 hover:underline"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Restore
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleArchive(cat)}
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
            className="bg-white rounded-xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-lg font-semibold">
                {editingId ? "Edit Category" : "New Category"}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} aria-label="Close modal">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Category Name *</label>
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
              <label className="block text-xs font-medium mb-1">Description</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 text-sm border rounded-lg"
              />
            </div>

            <ImageFieldInput
              label="Category Thumbnail Image (Used in Carousels & Header)"
              value={imageUrl}
              onChange={setImageUrl}
              folder="yashibridal/categories"
              mediaOptions={mediaOptions}
            />

            <div className="grid grid-cols-2 gap-3 items-center">
              <div>
                <label className="block text-xs font-medium mb-1">Display Order</label>
                <input
                  type="number"
                  min={0}
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(e.target.value)}
                  className="w-full px-3 py-2 text-sm border rounded-lg"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-sm pt-5">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                Visible on Storefront
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 border-t pt-3">
              <div>
                <label className="block text-xs font-medium mb-1">SEO Title (optional)</label>
                <input
                  value={seoTitle}
                  onChange={(e) => setSeoTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs border rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">SEO Meta Description</label>
                <textarea
                  rows={2}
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
                {saving ? "Saving..." : "Save Category"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
