"use client";

import React, { useState } from "react";
import { Plus, Archive, Pencil, RotateCcw, Check } from "lucide-react";
import { buildCloudinaryUrl, slugify } from "@repo/utils";
import { ImageFieldInput, type MediaPickerOption } from "../forms/ImageFieldInput";
import { Badge, Button, Card, Input, Modal, PageHeader, Textarea } from "../ui";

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
    <div className="space-y-5">
      <PageHeader
        eyebrow="Catalogue"
        title={`Categories (${items.length})`}
        description="Manage category thumbnails, display order, SEO metadata, and storefront visibility."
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
              <Plus className="w-4 h-4" /> Add Category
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

      {/* Desktop & Tablet Table */}
      <Card className="hidden md:block overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-[#0F1218] border-b border-slate-200 dark:border-[#232936] text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Slug</th>
                <th className="px-4 py-3">Products</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#232936]">
              {items.map((cat) => (
                <tr key={cat.id} className={cat.isArchived ? "opacity-60" : ""}>
                  <td className="px-4 py-3 text-xs font-mono text-slate-500">{cat.displayOrder}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700">
                        {cat.imageUrl ? (
                          <img
                            src={buildCloudinaryUrl(cat.imageUrl, 400, "1:1")}
                            alt={cat.name}
                            className="w-full h-full object-cover"
                          />
                        ) : null}
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 dark:text-white">{cat.name}</p>
                        {cat.description ? (
                          <p className="text-xs text-slate-500 line-clamp-1 max-w-xs">
                            {cat.description}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-500 text-xs">/{cat.slug}</td>
                  <td className="px-4 py-3 text-xs">{cat._count.products}</td>
                  <td className="px-4 py-3">
                    {cat.isArchived ? (
                      <Badge variant="neutral">Archived</Badge>
                    ) : (
                      <button type="button" onClick={() => void toggleActive(cat)}>
                        <Badge variant={cat.isActive ? "success" : "neutral"}>
                          {cat.isActive ? "Active" : "Hidden"}
                        </Badge>
                      </button>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => openEdit(cat)}
                        className="inline-flex items-center gap-1 text-xs text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                      >
                        <Pencil className="w-3.5 h-3.5" /> Edit
                      </button>
                      {cat.isArchived ? (
                        <button
                          type="button"
                          onClick={() => void handleRestore(cat)}
                          className="inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400 hover:underline"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Restore
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleArchive(cat)}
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
        {items.map((cat) => (
          <Card key={cat.id} className="p-3.5 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700">
                {cat.imageUrl ? (
                  <img
                    src={buildCloudinaryUrl(cat.imageUrl, 400, "1:1")}
                    alt={cat.name}
                    className="w-full h-full object-cover"
                  />
                ) : null}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold truncate">{cat.name}</p>
                <p className="text-xs text-slate-500">
                  #{cat.displayOrder} · /{cat.slug} · {cat._count.products} pieces
                </p>
              </div>
              <Badge variant={cat.isArchived ? "neutral" : cat.isActive ? "success" : "neutral"}>
                {cat.isArchived ? "Archived" : cat.isActive ? "Active" : "Hidden"}
              </Badge>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-[#232936] text-xs">
              <button type="button" onClick={() => openEdit(cat)} className="text-[#A67C52] font-medium">
                Edit Category
              </button>
              {cat.isArchived ? (
                <button type="button" onClick={() => void handleRestore(cat)} className="text-emerald-600">
                  Restore
                </button>
              ) : (
                <button type="button" onClick={() => void handleArchive(cat)} className="text-red-600">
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
        title={editingId ? "Edit Category" : "New Category"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Category Name *</label>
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
            <label className="block text-xs font-medium mb-1">Description</label>
            <Textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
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
              <Input
                type="number"
                min={0}
                value={displayOrder}
                onChange={(e) => setDisplayOrder(e.target.value)}
              />
            </div>
            <label className="inline-flex items-center gap-2 text-xs sm:text-sm pt-5">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              Visible on Storefront
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 border-t border-slate-100 dark:border-[#232936] pt-3">
            <div>
              <label className="block text-xs font-medium mb-1">SEO Title (optional)</label>
              <Input value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">SEO Meta Description</label>
              <Textarea
                rows={2}
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              <Check className="w-4 h-4" />
              {saving ? "Saving..." : "Save Category"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
