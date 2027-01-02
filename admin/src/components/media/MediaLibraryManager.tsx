"use client";

import React, { useState } from "react";
import { Upload, Trash2, Copy, Check, Pencil } from "lucide-react";
import { buildCloudinaryUrl, isVideoMedia } from "@repo/utils";
import { uploadFilesToCloudinary } from "../../lib/cloudinary-upload";
import { Button, Card, Input, Modal, PageHeader, Select } from "../ui";

interface MediaRow {
  id: string;
  cloudinaryPublicId: string;
  secureUrl: string;
  width: number;
  height: number;
  format: string;
  fileSizeBytes: number;
  altText: string;
  product: { id: string; name: string } | null;
}

export function MediaLibraryManager({
  initialItems,
  productOptions = [],
  cloudinaryConfigured,
}: {
  initialItems: MediaRow[];
  productOptions?: Array<{ id: string; name: string }>;
  cloudinaryConfigured: boolean;
}) {
  const [items, setItems] = useState<MediaRow[]>(initialItems);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ completed: number; total: number } | null>(
    null
  );
  const [message, setMessage] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [mediaType, setMediaType] = useState<"all" | "image" | "video">("all");
  const [unassignedOnly, setUnassignedOnly] = useState(false);
  const [editing, setEditing] = useState<MediaRow | null>(null);
  const [editAlt, setEditAlt] = useState("");
  const [editProductId, setEditProductId] = useState("");

  const reload = async (q = search, t = mediaType, un = unassignedOnly) => {
    const params = new URLSearchParams({ pageSize: "100", mediaType: t });
    if (q.trim()) params.set("search", q.trim());
    if (un) params.set("unassigned", "true");
    const res = await fetch(`/api/media?${params.toString()}`);
    if (res.ok) {
      const json = (await res.json()) as { items: MediaRow[] };
      setItems(json.items);
    }
  };

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setUploadProgress({ completed: 0, total: files.length });
    setMessage("");
    try {
      const uploaded = await uploadFilesToCloudinary(files, {
        folder: "yashibridal/products",
        onProgress: (p) => setUploadProgress({ completed: p.completed, total: p.total }),
      });
      await reload();
      setMessage(`Uploaded ${uploaded.length} asset(s) successfully.`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
      setUploadProgress(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this media asset from database and Cloudinary?")) return;
    const res = await fetch(`/api/media/${id}`, { method: "DELETE" });
    if (res.ok) await reload();
  };

  const openEdit = (item: MediaRow) => {
    setEditing(item);
    setEditAlt(item.altText);
    setEditProductId(item.product?.id ?? "");
  };

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const res = await fetch(`/api/media/${editing.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        altText: editAlt,
        productId: editProductId || null,
      }),
    });
    if (res.ok) {
      setEditing(null);
      setMessage("Media metadata updated.");
      await reload();
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Catalogue"
        title={`Media Library (${items.length})`}
        description="Signed direct Cloudinary uploads using standardized responsive widths (400 / 800 / 1200)."
        actions={
          <label className="inline-flex items-center gap-2 h-9 px-4 rounded-lg bg-[#2C1810] dark:bg-[#C8A074] text-white dark:text-[#0B0D11] text-xs font-medium cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            {uploading && uploadProgress
              ? `Uploading (${uploadProgress.completed}/${uploadProgress.total})...`
              : uploading
                ? "Uploading..."
                : "Upload Media"}
            <input
              type="file"
              multiple
              disabled={uploading}
              accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm,video/quicktime"
              onChange={(e) => {
                void handleUploadFiles(e.target.files);
                e.target.value = "";
              }}
              className="hidden"
            />
          </label>
        }
      />

      {!cloudinaryConfigured ? (
        <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 text-amber-900 dark:text-amber-200 text-xs rounded-xl p-4">
          Cloudinary credentials (<code>CLOUDINARY_CLOUD_NAME</code>,{" "}
          <code>CLOUDINARY_API_KEY</code>, <code>CLOUDINARY_API_SECRET</code>) are not configured
          in environment variables. Existing seeded assets remain visible below.
        </div>
      ) : null}

      <Card>
        <div className="p-3.5 flex flex-wrap items-center gap-3">
          <Input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              void reload(e.target.value, mediaType, unassignedOnly);
            }}
            placeholder="Search alt text or public ID..."
            className="sm:w-64"
          />
          <Select
            value={mediaType}
            onChange={(e) => {
              const next = e.target.value as "all" | "image" | "video";
              setMediaType(next);
              void reload(search, next, unassignedOnly);
            }}
            aria-label="Filter media type"
            className="sm:w-44"
          >
            <option value="all">All Media</option>
            <option value="image">Images Only</option>
            <option value="video">Videos Only</option>
          </Select>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={unassignedOnly}
              onChange={(e) => {
                setUnassignedOnly(e.target.checked);
                void reload(search, mediaType, e.target.checked);
              }}
            />
            Unassigned Only
          </label>
        </div>
      </Card>

      {message ? (
        <div className="bg-slate-900 dark:bg-slate-800 text-white text-xs px-4 py-2.5 rounded-xl">
          {message}
        </div>
      ) : null}

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
        {items.map((item) => (
          <Card key={item.id} className="overflow-hidden flex flex-col">
            <div className="aspect-[4/5] bg-slate-100 dark:bg-slate-900">
              {isVideoMedia(item.secureUrl, item.format) ? (
                <video
                  src={item.secureUrl}
                  poster={buildCloudinaryUrl(item.secureUrl, 400)}
                  controls
                  muted
                  playsInline
                  className="w-full h-full object-cover"
                />
              ) : (
                <img
                  src={buildCloudinaryUrl(item.secureUrl, 400)}
                  alt={item.altText}
                  className="w-full h-full object-cover"
                />
              )}
            </div>
            <div className="p-3 space-y-1.5 text-xs flex-1 flex flex-col justify-between">
              <div>
                <p className="font-medium text-slate-900 dark:text-white truncate">
                  {item.altText || item.cloudinaryPublicId}
                </p>
                <p className="text-slate-500">
                  {item.width}×{item.height} · {item.format.toUpperCase()}
                </p>
                {item.product ? (
                  <p className="text-[11px] text-[#8E6640] dark:text-[#C8A074] truncate mt-0.5">
                    Linked: {item.product.name}
                  </p>
                ) : (
                  <p className="text-[11px] text-slate-400 mt-0.5">Unassigned</p>
                )}
              </div>
              <div className="flex items-center justify-between pt-1.5 border-t border-slate-100 dark:border-[#232936]">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(item.secureUrl);
                    setCopiedId(item.id);
                    setTimeout(() => setCopiedId(null), 1500);
                  }}
                  className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-slate-900"
                >
                  {copiedId === item.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> URL
                    </>
                  )}
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    aria-label="Edit media metadata"
                    className="text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(item.id)}
                    aria-label="Delete image"
                    className="text-red-600 hover:text-red-800"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Edit Media Details"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveMeta} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Alt Text / Caption</label>
            <Input value={editAlt} onChange={(e) => setEditAlt(e.target.value)} />
          </div>
          {productOptions.length > 0 ? (
            <div>
              <label className="block text-xs font-medium mb-1">Assigned Product</label>
              <Select
                value={editProductId}
                onChange={(e) => setEditProductId(e.target.value)}
              >
                <option value="">Unassigned</option>
                {productOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </div>
          ) : null}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="submit" size="sm">
              Save Metadata
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
