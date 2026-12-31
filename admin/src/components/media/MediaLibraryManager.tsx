"use client";

import React, { useState } from "react";
import { Upload, Trash2, Copy, Check, Pencil, X } from "lucide-react";
import { buildCloudinaryUrl, isVideoMedia } from "@repo/utils";
import { uploadFilesToCloudinary } from "../../lib/cloudinary-upload";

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
    setMessage("");
    try {
      await uploadFilesToCloudinary(files, { folder: "yashibridal/products" });
      await reload();
      setMessage("Uploaded asset(s) successfully.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Media Library ({items.length})</h1>
          <p className="text-sm text-slate-500">
            Signed direct Cloudinary uploads using standardized responsive widths (400 / 800 / 1200).
          </p>
        </div>

        <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#2C1810] text-white text-sm font-medium cursor-pointer">
          <Upload className="w-4 h-4" />
          {uploading ? "Uploading..." : "Upload Media"}
          <input
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm,video/quicktime"
            onChange={(e) => handleUploadFiles(e.target.files)}
            className="hidden"
          />
        </label>
      </div>

      {!cloudinaryConfigured ? (
        <div className="bg-amber-50 border border-amber-200 text-amber-900 text-xs rounded-xl p-4">
          Cloudinary credentials (<code>CLOUDINARY_CLOUD_NAME</code>,{" "}
          <code>CLOUDINARY_API_KEY</code>, <code>CLOUDINARY_API_SECRET</code>) are not configured
          in environment variables. Existing seeded assets remain visible below.
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3 bg-white p-4 rounded-xl border border-slate-200">
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            void reload(e.target.value, mediaType, unassignedOnly);
          }}
          placeholder="Search alt text or public ID..."
          className="px-3 py-2 text-sm border rounded-lg w-64"
        />
        <select
          value={mediaType}
          onChange={(e) => {
            const next = e.target.value as "all" | "image" | "video";
            setMediaType(next);
            void reload(search, next, unassignedOnly);
          }}
          aria-label="Filter media type"
          className="px-3 py-2 text-sm border rounded-lg"
        >
          <option value="all">All Media</option>
          <option value="image">Images Only</option>
          <option value="video">Videos Only</option>
        </select>
        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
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

      {message ? (
        <div className="bg-slate-900 text-white text-xs px-4 py-2.5 rounded-lg">{message}</div>
      ) : null}

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {items.map((item) => (
          <div
            key={item.id}
            className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
          >
            <div className="aspect-[4/5] bg-slate-100">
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
                <p className="font-medium text-slate-900 truncate">
                  {item.altText || item.cloudinaryPublicId}
                </p>
                <p className="text-slate-500">
                  {item.width}×{item.height} · {item.format.toUpperCase()}
                </p>
                {item.product ? (
                  <p className="text-[11px] text-[#8E6640] truncate mt-0.5">
                    Linked: {item.product.name}
                  </p>
                ) : (
                  <p className="text-[11px] text-slate-400 mt-0.5">Unassigned</p>
                )}
              </div>
              <div className="flex items-center justify-between pt-1.5 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(item.secureUrl);
                    setCopiedId(item.id);
                    setTimeout(() => setCopiedId(null), 1500);
                  }}
                  className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900"
                >
                  {copiedId === item.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" /> Copied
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
                    className="text-slate-600 hover:text-slate-900"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    aria-label="Delete image"
                    className="text-red-600 hover:text-red-800"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {editing ? (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveMeta}
            className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-base font-semibold">Edit Media Details</h2>
              <button type="button" onClick={() => setEditing(null)}>
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Alt Text / Caption</label>
              <input
                value={editAlt}
                onChange={(e) => setEditAlt(e.target.value)}
                className="w-full px-3 py-2 text-sm border rounded-lg"
              />
            </div>
            {productOptions.length > 0 ? (
              <div>
                <label className="block text-xs font-medium mb-1">Assigned Product</label>
                <select
                  value={editProductId}
                  onChange={(e) => setEditProductId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border rounded-lg"
                >
                  <option value="">Unassigned</option>
                  {productOptions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 text-xs border rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs bg-[#2C1810] text-white rounded-lg"
              >
                Save Metadata
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
