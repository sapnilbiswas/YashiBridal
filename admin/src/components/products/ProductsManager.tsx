"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  createColumnHelper,
} from "@tanstack/react-table";
import { Plus, Pencil, Archive, Check, X, Upload, Star } from "lucide-react";
import {
  BRIDAL_COLOR_FAMILIES,
  BRIDAL_COLOR_TAXONOMY,
  BRIDAL_EMBELLISHMENT_LEVELS,
  BRIDAL_EMBROIDERY_TECHNIQUES,
  BRIDAL_FABRICS,
  BRIDAL_MOTIFS,
  BRIDAL_OCCASIONS,
  BRIDAL_STYLES,
  buildCloudinaryUrl,
  formatINR,
  paiseToRupees,
  resolveColorDefinition,
  rupeesToPaise,
  slugify,
} from "@repo/utils";

interface ProductRow {
  id: string;
  name: string;
  slug: string;
  shortDescription: string;
  fullDescription: string;
  basePricePaise: number;
  originalPricePaise: number | null;
  categoryId: string;
  category: { id: string; name: string };
  isActive: boolean;
  isFeatured: boolean;
  images: Array<{
    id: string;
    cloudinaryPublicId: string;
    secureUrl: string;
    width: number;
    height: number;
    format: string;
    fileSizeBytes: number;
    altText: string;
    displayOrder: number;
    isPrimary: boolean;
  }>;
  _count: { variants: number };
}

interface CategoryOption {
  id: string;
  name: string;
}

interface CollectionOption {
  id: string;
  name: string;
}

interface VariantDraft {
  name: string;
  sku: string;
  color: string;
  size: string;
  imageUrl: string;
  isActive: boolean;
  priceOverrideRupees: string;
}

interface ImageDraft {
  cloudinaryPublicId: string;
  secureUrl: string;
  width: number;
  height: number;
  format: string;
  fileSizeBytes: number;
  altText: string;
  displayOrder: number;
  isPrimary: boolean;
}

const columnHelper = createColumnHelper<ProductRow>();

export function ProductsManager({
  initialProducts,
  total,
  initialTotalPages = 1,
  categories,
  collections,
  storefrontUrl,
}: {
  initialProducts: ProductRow[];
  total: number;
  initialTotalPages?: number;
  categories: CategoryOption[];
  collections: CollectionOption[];
  storefrontUrl: string;
}) {
  const router = useRouter();
  const [products, setProducts] = useState<ProductRow[]>(initialProducts);
  const [totalCount, setTotalCount] = useState(total);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Form states
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [shortDescription, setShortDescription] = useState("");
  const [fullDescription, setFullDescription] = useState("");
  const [basePriceRupees, setBasePriceRupees] = useState("");
  const [originalPriceRupees, setOriginalPriceRupees] = useState("");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [selectedCollections, setSelectedCollections] = useState<string[]>([]);
  const [colorAttr, setColorAttr] = useState("");
  const [fabricAttr, setFabricAttr] = useState("");
  const [primaryColorFamily, setPrimaryColorFamily] = useState<string>(BRIDAL_COLOR_FAMILIES[0]);
  const [primaryShade, setPrimaryShade] = useState("");
  const [primaryColorHex, setPrimaryColorHex] = useState("#B21F28");
  const [secondaryShade, setSecondaryShade] = useState("");
  const [secondaryColorHex, setSecondaryColorHex] = useState("");
  const [metallicAccent, setMetallicAccent] = useState("");
  const [isDualTone, setIsDualTone] = useState(false);
  const [isMulticolour, setIsMulticolour] = useState(false);
  const [paletteTone, setPaletteTone] = useState("Jewel-Tone");
  const [selectedFabrics, setSelectedFabrics] = useState<string[]>([]);
  const [selectedCrafts, setSelectedCrafts] = useState<string[]>([]);
  const [selectedOccasions, setSelectedOccasions] = useState<string[]>([]);
  const [selectedStyles, setSelectedStyles] = useState<string[]>([]);
  const [selectedMotifs, setSelectedMotifs] = useState<string[]>([]);
  const [embellishmentLevel, setEmbellishmentLevel] = useState<string>("Heavy");
  const [silhouette, setSilhouette] = useState("");
  const [neckline, setNeckline] = useState("");
  const [sleeveStyle, setSleeveStyle] = useState("");
  const [borderStyle, setBorderStyle] = useState("");
  const [isNewArrival, setIsNewArrival] = useState(false);
  const [customizationAvailable, setCustomizationAvailable] = useState(true);
  const [modelUrl, setModelUrl] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [isFeatured, setIsFeatured] = useState(false);
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [variants, setVariants] = useState<VariantDraft[]>([
    {
      name: "Standard Couture Fit",
      sku: "",
      color: "",
      size: "Custom Bespoke",
      imageUrl: "",
      isActive: true,
      priceOverrideRupees: "",
    },
  ]);
  const [images, setImages] = useState<ImageDraft[]>([]);
  const [manualImageUrl, setManualImageUrl] = useState("");

  const showToast = (type: "ok" | "err", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const refreshList = async (
    q = search,
    st = statusFilter,
    catId = categoryFilter,
    targetPage = page
  ) => {
    const params = new URLSearchParams();
    if (q) params.set("search", q);
    if (st) params.set("status", st);
    if (catId) params.set("categoryId", catId);
    params.set("page", String(targetPage));
    params.set("pageSize", "20");
    const res = await fetch(`/api/products?${params.toString()}`);
    if (res.ok) {
      const json = (await res.json()) as {
        items: ProductRow[];
        total: number;
        page: number;
        totalPages: number;
      };
      setProducts(json.items);
      setTotalCount(json.total);
      setPage(json.page);
      setTotalPages(json.totalPages);
    }
  };

  const openCreate = () => {
    setEditingId(null);
    setName("");
    setSlug("");
    setShortDescription("");
    setFullDescription("");
    setBasePriceRupees("");
    setOriginalPriceRupees("");
    setCategoryId(categories[0]?.id ?? "");
    setSelectedCollections([]);
    setColorAttr("");
    setFabricAttr("");
    setPrimaryColorFamily(BRIDAL_COLOR_FAMILIES[0]);
    setPrimaryShade("");
    setPrimaryColorHex("#B21F28");
    setSecondaryShade("");
    setSecondaryColorHex("");
    setMetallicAccent("");
    setIsDualTone(false);
    setIsMulticolour(false);
    setPaletteTone("Jewel-Tone");
    setSelectedFabrics([]);
    setSelectedCrafts([]);
    setSelectedOccasions(["Wedding"]);
    setSelectedStyles(["Traditional"]);
    setSelectedMotifs([]);
    setEmbellishmentLevel("Heavy");
    setSilhouette("");
    setNeckline("");
    setSleeveStyle("");
    setBorderStyle("");
    setIsNewArrival(false);
    setCustomizationAvailable(true);
    setModelUrl("");
    setIsActive(true);
    setIsFeatured(false);
    setSeoTitle("");
    setSeoDescription("");
    setVariants([
      {
        name: "Standard Couture Fit",
        sku: "",
        color: "",
        size: "Custom Bespoke",
        imageUrl: "",
        isActive: true,
        priceOverrideRupees: "",
      },
    ]);
    setImages([]);
    setModalOpen(true);
  };

  const openEdit = async (id: string) => {
    const res = await fetch(`/api/products/${id}`);
    if (!res.ok) return;
    const { item } = (await res.json()) as {
      item: ProductRow & {
        attributes: Record<string, string>;
        isNewArrival?: boolean;
        primaryColorFamily?: string | null;
        primaryShade?: string | null;
        primaryColorHex?: string | null;
        secondaryShade?: string | null;
        secondaryColorHex?: string | null;
        metallicAccent?: string | null;
        isDualTone?: boolean;
        isMulticolour?: boolean;
        paletteTone?: string | null;
        fabrics?: string[];
        embroideryTechniques?: string[];
        occasions?: string[];
        styles?: string[];
        motifs?: string[];
        embellishmentLevel?: string | null;
        silhouette?: string | null;
        neckline?: string | null;
        sleeveStyle?: string | null;
        borderStyle?: string | null;
        customizationAvailable?: boolean;
        seoTitle?: string | null;
        seoDescription?: string | null;
        model3d?: { modelUrl: string } | null;
        collections: Array<{ collectionId: string }>;
        variants: Array<{
          name: string;
          sku: string | null;
          isActive?: boolean;
          attributes: Record<string, string>;
          priceOverridePaise: number | null;
        }>;
      };
    };

    setEditingId(item.id);
    setName(item.name);
    setSlug(item.slug);
    setShortDescription(item.shortDescription);
    setFullDescription(item.fullDescription);
    setBasePriceRupees(String(paiseToRupees(item.basePricePaise)));
    setOriginalPriceRupees(
      item.originalPricePaise ? String(paiseToRupees(item.originalPricePaise)) : ""
    );
    setCategoryId(item.categoryId);
    setSelectedCollections(item.collections.map((c) => c.collectionId));
    setColorAttr(item.attributes?.Color ?? "");
    setFabricAttr(item.attributes?.Fabric ?? "");
    setPrimaryColorFamily(item.primaryColorFamily ?? BRIDAL_COLOR_FAMILIES[0]);
    setPrimaryShade(item.primaryShade ?? item.attributes?.Color ?? "");
    setPrimaryColorHex(item.primaryColorHex ?? "#B21F28");
    setSecondaryShade(item.secondaryShade ?? "");
    setSecondaryColorHex(item.secondaryColorHex ?? "");
    setMetallicAccent(item.metallicAccent ?? "");
    setIsDualTone(Boolean(item.isDualTone));
    setIsMulticolour(Boolean(item.isMulticolour));
    setPaletteTone(item.paletteTone ?? "Jewel-Tone");
    setSelectedFabrics(item.fabrics ?? []);
    setSelectedCrafts(item.embroideryTechniques ?? []);
    setSelectedOccasions(item.occasions ?? []);
    setSelectedStyles(item.styles ?? []);
    setSelectedMotifs(item.motifs ?? []);
    setEmbellishmentLevel(item.embellishmentLevel ?? "Heavy");
    setSilhouette(item.silhouette ?? "");
    setNeckline(item.neckline ?? "");
    setSleeveStyle(item.sleeveStyle ?? "");
    setBorderStyle(item.borderStyle ?? "");
    setIsNewArrival(Boolean(item.isNewArrival));
    setCustomizationAvailable(item.customizationAvailable ?? true);
    setModelUrl(item.model3d?.modelUrl ?? "");
    setIsActive(item.isActive);
    setIsFeatured(item.isFeatured);
    setSeoTitle(item.seoTitle ?? "");
    setSeoDescription(item.seoDescription ?? "");
    setVariants(
      item.variants.length > 0
        ? item.variants.map((v) => ({
            name: v.name,
            sku: v.sku ?? "",
            color: v.attributes?.Color ?? "",
            size: v.attributes?.Size ?? "",
            imageUrl: v.attributes?.imageUrl ?? "",
            isActive: v.isActive ?? true,
            priceOverrideRupees: v.priceOverridePaise
              ? String(paiseToRupees(v.priceOverridePaise))
              : "",
          }))
        : [
            {
              name: "Standard",
              sku: "",
              color: "",
              size: "",
              imageUrl: "",
              isActive: true,
              priceOverrideRupees: "",
            },
          ]
    );
    setImages(item.images);
    setModalOpen(true);
  };

  const handleCloudinaryUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const sigRes = await fetch("/api/upload-signature", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ folder: "yashibridal/products" }),
    });
    if (!sigRes.ok) {
      const errJson = (await sigRes.json()) as { error?: { message?: string } };
      showToast(
        "err",
        errJson.error?.message || "Cloudinary is not configured. Use image URL entry below in dev."
      );
      return;
    }

    const sig = (await sigRes.json()) as {
      cloudName: string;
      apiKey: string;
      timestamp: number;
      folder: string;
      signature: string;
    };

    for (const file of Array.from(files)) {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("api_key", sig.apiKey);
      fd.append("timestamp", String(sig.timestamp));
      fd.append("signature", sig.signature);
      fd.append("folder", sig.folder);

      const uploadRes = await fetch(
        `https://api.cloudinary.com/v1_1/${sig.cloudName}/auto/upload`,
        { method: "POST", body: fd }
      );
      if (!uploadRes.ok) {
        showToast("err", `Upload failed for ${file.name}`);
        continue;
      }
      const data = (await uploadRes.json()) as {
        public_id: string;
        secure_url: string;
        width: number;
        height: number;
        format: string;
        bytes: number;
      };
      setImages((prev) => [
        ...prev,
        {
          cloudinaryPublicId: data.public_id,
          secureUrl: data.secure_url,
          width: data.width,
          height: data.height,
          format: data.format,
          fileSizeBytes: data.bytes,
          altText: name || file.name,
          displayOrder: prev.length,
          isPrimary: prev.length === 0,
        },
      ]);
    }
    showToast("ok", "Uploaded image(s) to Cloudinary");
  };

  const addManualImage = () => {
    const trimmed = manualImageUrl.trim();
    if (!trimmed) return;
    setImages((prev) => [
      ...prev,
      {
        cloudinaryPublicId: `manual/${Date.now()}-${prev.length}`,
        secureUrl: trimmed,
        width: 1200,
        height: 1500,
        format: "png",
        fileSizeBytes: 50000,
        altText: name || "Product image",
        displayOrder: prev.length,
        isPrimary: prev.length === 0,
      },
    ]);
    setManualImageUrl("");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name,
        slug: slug || slugify(name),
        shortDescription,
        fullDescription,
        basePricePaise: rupeesToPaise(Number(basePriceRupees)),
        originalPricePaise: originalPriceRupees
          ? rupeesToPaise(Number(originalPriceRupees))
          : null,
        categoryId,
        collectionIds: selectedCollections,
        attributes: {
          ...(colorAttr || primaryShade ? { Color: colorAttr || primaryShade } : {}),
          ...(fabricAttr || selectedFabrics[0]
            ? { Fabric: fabricAttr || selectedFabrics[0] }
            : {}),
          ...(selectedCrafts[0] ? { Craft: selectedCrafts.join(", ") } : {}),
        },
        isActive,
        isFeatured,
        isNewArrival,
        primaryColorFamily,
        primaryShade: primaryShade || colorAttr || null,
        primaryColorHex: primaryColorHex || null,
        secondaryShade: secondaryShade || null,
        secondaryColorHex: secondaryColorHex || null,
        metallicAccent: metallicAccent || null,
        isDualTone,
        isMulticolour,
        paletteTone,
        fabrics: selectedFabrics,
        embroideryTechniques: selectedCrafts,
        occasions: selectedOccasions,
        styles: selectedStyles,
        motifs: selectedMotifs,
        embellishmentLevel,
        silhouette: silhouette || null,
        neckline: neckline || null,
        sleeveStyle: sleeveStyle || null,
        borderStyle: borderStyle || null,
        customizationAvailable,
        seoTitle: seoTitle || null,
        seoDescription: seoDescription || null,
        variants: variants.map((v, idx) => ({
          name: v.name,
          sku: v.sku || null,
          attributes: {
            ...(v.color ? { Color: v.color } : {}),
            ...(v.size ? { Size: v.size } : {}),
            ...(v.imageUrl ? { imageUrl: v.imageUrl } : {}),
          },
          priceOverridePaise: v.priceOverrideRupees
            ? rupeesToPaise(Number(v.priceOverrideRupees))
            : null,
          isActive: v.isActive,
          displayOrder: idx,
        })),
        images: images.map((img, idx) => ({
          ...img,
          displayOrder: idx,
          isPrimary: idx === 0,
        })),
        model3d: modelUrl.trim()
          ? {
              modelUrl: modelUrl.trim(),
              format: "GLB" as const,
              altDescription: `${name} 3D model`,
            }
          : null,
      };

      const res = await fetch(editingId ? `/api/products/${editingId}` : "/api/products", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = (await res.json()) as { error?: { message?: string } };
        showToast("err", err.error?.message || "Failed to save product");
        return;
      }

      setModalOpen(false);
      await refreshList();
      router.refresh();
      showToast("ok", editingId ? "Product updated & storefront revalidated" : "Product created");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (row: ProductRow) => {
    const res = await fetch(`/api/products/${row.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !row.isActive }),
    });
    if (res.ok) {
      await refreshList();
      showToast("ok", `Product ${!row.isActive ? "activated" : "deactivated"}`);
    }
  };

  const toggleFeatured = async (row: ProductRow) => {
    const res = await fetch(`/api/products/${row.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isFeatured: !row.isFeatured }),
    });
    if (res.ok) {
      await refreshList();
      showToast("ok", `Product ${!row.isFeatured ? "marked featured" : "removed from featured"}`);
    }
  };

  const handleBulkPatch = async (patch: { isActive?: boolean; isFeatured?: boolean }) => {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    try {
      await Promise.all(
        selectedIds.map((id) =>
          fetch(`/api/products/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(patch),
          })
        )
      );
      setSelectedIds([]);
      await refreshList();
      showToast("ok", `Updated ${selectedIds.length} product(s) & revalidated storefront`);
    } finally {
      setBulkBusy(false);
    }
  };

  const handleArchive = async (row: ProductRow) => {
    if (!window.confirm(`Archive "${row.name}"? Historical analytics will be preserved.`)) {
      return;
    }
    const res = await fetch(`/api/products/${row.id}`, { method: "DELETE" });
    if (res.ok) {
      await refreshList();
      showToast("ok", "Product archived");
    }
  };

  const columns = useMemo(
    () => [
      columnHelper.display({
        id: "select",
        header: () => (
          <input
            type="checkbox"
            aria-label="Select all products on page"
            checked={products.length > 0 && selectedIds.length === products.length}
            onChange={(e) =>
              setSelectedIds(e.target.checked ? products.map((p) => p.id) : [])
            }
          />
        ),
        cell: (info) => {
          const id = info.row.original.id;
          return (
            <input
              type="checkbox"
              aria-label={`Select ${info.row.original.name}`}
              checked={selectedIds.includes(id)}
              onChange={(e) =>
                setSelectedIds((prev) =>
                  e.target.checked ? [...prev, id] : prev.filter((x) => x !== id)
                )
              }
            />
          );
        },
      }),
      columnHelper.accessor("name", {
        header: "Product",
        cell: (info) => {
          const row = info.row.original;
          return (
            <div className="flex items-center gap-3">
              <div className="w-10 h-12 bg-slate-100 rounded overflow-hidden shrink-0">
                {row.images[0] ? (
                  <img
                    src={buildCloudinaryUrl(row.images[0].secureUrl, 400)}
                    alt={row.name}
                    className="w-full h-full object-cover"
                  />
                ) : null}
              </div>
              <div className="min-w-0">
                <p className="font-medium text-slate-900 truncate">{row.name}</p>
                <p className="text-xs text-slate-500">/{row.slug}</p>
              </div>
            </div>
          );
        },
      }),
      columnHelper.accessor((row) => row.category.name, {
        id: "category",
        header: "Category",
      }),
      columnHelper.accessor("basePricePaise", {
        header: "Price",
        cell: (info) => (
          <span className="font-medium text-slate-900">{formatINR(info.getValue())}</span>
        ),
      }),
      columnHelper.accessor((row) => row._count.variants, {
        id: "variants",
        header: "Variants",
        cell: (info) => `${info.getValue()} options`,
      }),
      columnHelper.accessor("isActive", {
        header: "Status",
        cell: (info) => {
          const row = info.row.original;
          return (
            <button
              type="button"
              onClick={() => toggleActive(row)}
              className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                row.isActive
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-slate-100 text-slate-600 border border-slate-200"
              }`}
            >
              {row.isActive ? "Active" : "Inactive"}
            </button>
          );
        },
      }),
      columnHelper.accessor("isFeatured", {
        header: "Featured",
        cell: (info) => {
          const row = info.row.original;
          return (
            <button
              type="button"
              onClick={() => toggleFeatured(row)}
              className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                row.isFeatured
                  ? "bg-amber-50 text-amber-800 border border-amber-200"
                  : "bg-slate-100 text-slate-500 border border-slate-200"
              }`}
            >
              {row.isFeatured ? "Featured" : "Standard"}
            </button>
          );
        },
      }),
      columnHelper.display({
        id: "actions",
        header: "Actions",
        cell: (info) => {
          const row = info.row.original;
          return (
            <div className="flex items-center gap-2">
              <a
                href={`${storefrontUrl}/products/${row.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-[#A67C52] hover:underline"
              >
                Preview
              </a>
              <button
                type="button"
                onClick={() => openEdit(row.id)}
                className="p-1.5 text-slate-600 hover:text-slate-900"
                aria-label={`Edit ${row.name}`}
              >
                <Pencil className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleArchive(row)}
                className="p-1.5 text-slate-500 hover:text-red-700"
                aria-label={`Archive ${row.name}`}
              >
                <Archive className="w-4 h-4" />
              </button>
            </div>
          );
        },
      }),
    ],
    [storefrontUrl, products, selectedIds]
  );

  const table = useReactTable({
    data: products,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="space-y-6">
      {toast ? (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-lg shadow-lg text-sm text-white ${
            toast.type === "ok" ? "bg-emerald-700" : "bg-red-700"
          }`}
        >
          {toast.text}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Products ({totalCount})</h1>
          <p className="text-sm text-slate-500">
            Manage catalogue items, variants, pricing, and 3D models. Inventory quantities are
            intentionally excluded.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#2C1810] text-white text-sm font-medium"
        >
          <Plus className="w-4 h-4" /> Add Product
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3 bg-white p-4 rounded-xl border border-slate-200">
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            void refreshList(e.target.value, statusFilter, categoryFilter, 1);
          }}
          placeholder="Search product name or slug..."
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg w-72"
        />
        <select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            void refreshList(search, statusFilter, e.target.value, 1);
          }}
          aria-label="Filter by category"
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            void refreshList(search, e.target.value, categoryFilter, 1);
          }}
          aria-label="Filter by status"
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
        >
          <option value="ALL">All Non-Archived</option>
          <option value="ACTIVE">Active Only</option>
          <option value="INACTIVE">Inactive Only</option>
          <option value="ARCHIVED">Archived</option>
        </select>
      </div>

      {selectedIds.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FAF8F5] border border-[#E5C89B] px-4 py-3 rounded-xl text-xs">
          <span className="font-semibold text-slate-900">
            {selectedIds.length} product(s) selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void handleBulkPatch({ isActive: true })}
              className="px-3 py-1.5 rounded bg-emerald-700 text-white font-medium disabled:opacity-50"
            >
              Activate Selected
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void handleBulkPatch({ isActive: false })}
              className="px-3 py-1.5 rounded bg-slate-700 text-white font-medium disabled:opacity-50"
            >
              Deactivate Selected
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void handleBulkPatch({ isFeatured: true })}
              className="px-3 py-1.5 rounded bg-[#A67C52] text-white font-medium disabled:opacity-50"
            >
              Mark Featured
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void handleBulkPatch({ isFeatured: false })}
              className="px-3 py-1.5 rounded border border-slate-300 bg-white text-slate-700"
            >
              Unfeature
            </button>
          </div>
        </div>
      ) : null}

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((h) => (
                  <th key={h.id} className="px-4 py-3 font-semibold">
                    {flexRender(h.column.columnDef.header, h.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-slate-100">
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id} className="hover:bg-slate-50">
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className="px-4 py-3">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 ? (
        <div className="flex items-center justify-between bg-white px-4 py-3 rounded-xl border border-slate-200 text-sm text-slate-600">
          <span>
            Page {page} of {totalPages} ({totalCount} total products)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => void refreshList(search, statusFilter, categoryFilter, page - 1)}
              className="px-3 py-1.5 border border-slate-300 rounded-lg disabled:opacity-40 hover:bg-slate-50"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => void refreshList(search, statusFilter, categoryFilter, page + 1)}
              className="px-3 py-1.5 border border-slate-300 rounded-lg disabled:opacity-40 hover:bg-slate-50"
            >
              Next
            </button>
          </div>
        </div>
      ) : null}

      {modalOpen ? (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSave}
            className="bg-white rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-xl"
          >
            <div className="flex items-center justify-between border-b pb-3">
              <h2 className="text-lg font-semibold">
                {editingId ? "Edit Product" : "Create Product"}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Product Name *</label>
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
              <div>
                <label className="block text-xs font-medium mb-1">Base Price (₹ INR) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={basePriceRupees}
                  onChange={(e) => setBasePriceRupees(e.target.value)}
                  className="w-full px-3 py-2 text-sm border rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Original Price (₹ Optional)</label>
                <input
                  type="number"
                  step="0.01"
                  value={originalPriceRupees}
                  onChange={(e) => setOriginalPriceRupees(e.target.value)}
                  className="w-full px-3 py-2 text-sm border rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Category *</label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border rounded-lg"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">3D GLB/GLTF URL (Optional)</label>
                <input
                  value={modelUrl}
                  onChange={(e) => setModelUrl(e.target.value)}
                  placeholder="/models/bridal-medallion.glb"
                  className="w-full px-3 py-2 text-sm border rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Color Display Label</label>
                <input
                  value={colorAttr}
                  onChange={(e) => {
                    setColorAttr(e.target.value);
                    const resolved = resolveColorDefinition(e.target.value);
                    if (!primaryShade) setPrimaryShade(resolved.shadeName);
                    setPrimaryColorFamily(resolved.colorFamily);
                    setPrimaryColorHex(resolved.hexPrimary);
                  }}
                  placeholder="Sindoori Crimson"
                  className="w-full px-3 py-2 text-sm border rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Primary Fabric Label</label>
                <input
                  value={fabricAttr}
                  onChange={(e) => setFabricAttr(e.target.value)}
                  placeholder="Pure Raw Silk"
                  className="w-full px-3 py-2 text-sm border rounded-lg"
                />
              </div>
            </div>

            <div className="border rounded-xl p-4 bg-slate-50/70 space-y-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Elasticsearch Discovery &amp; Fashion Attributes
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Primary Shade Preset</label>
                  <select
                    value={primaryShade}
                    onChange={(e) => {
                      const def = BRIDAL_COLOR_TAXONOMY.find(
                        (d) => d.shadeName === e.target.value
                      );
                      setPrimaryShade(e.target.value);
                      if (def) {
                        setPrimaryColorFamily(def.colorFamily);
                        setPrimaryColorHex(def.hexPrimary);
                        setPaletteTone(def.paletteTone);
                        setIsDualTone(def.isDualTone);
                        setIsMulticolour(def.isMulticolour);
                      }
                    }}
                    className="w-full px-2.5 py-2 text-xs border rounded-lg bg-white"
                  >
                    <option value="">Select Shade...</option>
                    {BRIDAL_COLOR_TAXONOMY.map((c) => (
                      <option key={c.slug} value={c.shadeName}>
                        {c.shadeName} ({c.colorFamily})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Colour Family</label>
                  <select
                    value={primaryColorFamily}
                    onChange={(e) => setPrimaryColorFamily(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs border rounded-lg bg-white"
                  >
                    {BRIDAL_COLOR_FAMILIES.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Primary Swatch Hex</label>
                  <div className="flex items-center gap-2">
                    <span
                      className="w-6 h-6 rounded-full border shrink-0"
                      style={{ backgroundColor: primaryColorHex }}
                    />
                    <input
                      value={primaryColorHex}
                      onChange={(e) => setPrimaryColorHex(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs border rounded-lg bg-white font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Embellishment</label>
                  <select
                    value={embellishmentLevel}
                    onChange={(e) => setEmbellishmentLevel(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs border rounded-lg bg-white"
                  >
                    {BRIDAL_EMBELLISHMENT_LEVELS.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Palette Tone</label>
                  <select
                    value={paletteTone}
                    onChange={(e) => setPaletteTone(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs border rounded-lg bg-white"
                  >
                    {["Jewel-Tone", "Pastel", "Metallic", "Earthy", "Neutral"].map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Metallic Accent</label>
                  <input
                    value={metallicAccent}
                    onChange={(e) => setMetallicAccent(e.target.value)}
                    placeholder="Antique Gold"
                    className="w-full px-2.5 py-2 text-xs border rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Silhouette</label>
                  <input
                    value={silhouette}
                    onChange={(e) => setSilhouette(e.target.value)}
                    placeholder="24-Kali Lehenga"
                    className="w-full px-2.5 py-2 text-xs border rounded-lg bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Neckline</label>
                  <input
                    value={neckline}
                    onChange={(e) => setNeckline(e.target.value)}
                    placeholder="Sweetheart / V-Neck"
                    className="w-full px-2.5 py-2 text-xs border rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Sleeve Style</label>
                  <input
                    value={sleeveStyle}
                    onChange={(e) => setSleeveStyle(e.target.value)}
                    placeholder="Full Sheer Chiffon"
                    className="w-full px-2.5 py-2 text-xs border rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Border Style</label>
                  <input
                    value={borderStyle}
                    onChange={(e) => setBorderStyle(e.target.value)}
                    placeholder="Scalloped Zardozi Hem"
                    className="w-full px-2.5 py-2 text-xs border rounded-lg bg-white"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-4 text-xs">
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={isNewArrival}
                    onChange={(e) => setIsNewArrival(e.target.checked)}
                  />
                  New Arrival
                </label>
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={customizationAvailable}
                    onChange={(e) => setCustomizationAvailable(e.target.checked)}
                  />
                  Bespoke Customization
                </label>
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
                    checked={isMulticolour}
                    onChange={(e) => setIsMulticolour(e.target.checked)}
                  />
                  Multicolour / Ombré
                </label>
              </div>

              {[
                { label: "Fabrics", options: BRIDAL_FABRICS, state: selectedFabrics, setter: setSelectedFabrics },
                { label: "Embroidery & Craftsmanship", options: BRIDAL_EMBROIDERY_TECHNIQUES, state: selectedCrafts, setter: setSelectedCrafts },
                { label: "Occasions", options: BRIDAL_OCCASIONS, state: selectedOccasions, setter: setSelectedOccasions },
                { label: "Styles", options: BRIDAL_STYLES, state: selectedStyles, setter: setSelectedStyles },
                { label: "Motifs", options: BRIDAL_MOTIFS, state: selectedMotifs, setter: setSelectedMotifs },
              ].map((group) => (
                <div key={group.label}>
                  <p className="text-[11px] font-medium text-slate-600 mb-1.5">{group.label}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {group.options.map((opt) => {
                      const active = group.state.includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            group.setter((prev) =>
                              active ? prev.filter((x) => x !== opt) : [...prev, opt]
                            )
                          }
                          className={`px-2 py-0.5 text-[11px] rounded border ${
                            active
                              ? "bg-[#2C1810] text-white border-[#2C1810]"
                              : "bg-white text-slate-600 border-slate-300"
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Collections</label>
              <div className="flex flex-wrap gap-2">
                {collections.map((col) => {
                  const checked = selectedCollections.includes(col.id);
                  return (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() =>
                        setSelectedCollections((prev) =>
                          checked ? prev.filter((id) => id !== col.id) : [...prev, col.id]
                        )
                      }
                      className={`px-3 py-1 text-xs rounded-full border ${
                        checked
                          ? "bg-[#2C1810] text-white border-[#2C1810]"
                          : "bg-slate-50 text-slate-700 border-slate-300"
                      }`}
                    >
                      {col.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Short Description *</label>
              <input
                required
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                className="w-full px-3 py-2 text-sm border rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Full Description *</label>
              <textarea
                required
                rows={3}
                value={fullDescription}
                onChange={(e) => setFullDescription(e.target.value)}
                className="w-full px-3 py-2 text-sm border rounded-lg"
              />
            </div>

            {/* Variants (No stock quantities) */}
            <div className="space-y-2 border-t pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase text-slate-600">
                  Product Variants (Options, Sizes, Prices &amp; Linked Photos)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setVariants((prev) => [
                      ...prev,
                      {
                        name: "",
                        sku: "",
                        color: "",
                        size: "",
                        imageUrl: "",
                        isActive: true,
                        priceOverrideRupees: "",
                      },
                    ])
                  }
                  className="text-xs text-[#A67C52] font-medium"
                >
                  + Add Variant
                </button>
              </div>
              {variants.map((v, idx) => (
                <div
                  key={idx}
                  className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2"
                >
                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-center">
                    <input
                      required
                      placeholder="Variant Name"
                      value={v.name}
                      onChange={(e) =>
                        setVariants((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x))
                        )
                      }
                      className="px-2 py-1.5 text-xs border rounded bg-white sm:col-span-2"
                    />
                    <input
                      placeholder="SKU"
                      value={v.sku}
                      onChange={(e) =>
                        setVariants((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, sku: e.target.value } : x))
                        )
                      }
                      className="px-2 py-1.5 text-xs border rounded bg-white"
                    />
                    <input
                      placeholder="Color"
                      value={v.color}
                      onChange={(e) =>
                        setVariants((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, color: e.target.value } : x))
                        )
                      }
                      className="px-2 py-1.5 text-xs border rounded bg-white"
                    />
                    <input
                      placeholder="Size (e.g. Custom / M)"
                      value={v.size}
                      onChange={(e) =>
                        setVariants((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, size: e.target.value } : x))
                        )
                      }
                      className="px-2 py-1.5 text-xs border rounded bg-white"
                    />
                    <input
                      placeholder="Price ₹ override"
                      type="number"
                      value={v.priceOverrideRupees}
                      onChange={(e) =>
                        setVariants((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, priceOverrideRupees: e.target.value } : x
                          )
                        )
                      }
                      className="px-2 py-1.5 text-xs border rounded bg-white"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                      <span className="text-[11px] text-slate-500 shrink-0">Option Photo:</span>
                      <select
                        value={v.imageUrl}
                        onChange={(e) =>
                          setVariants((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, imageUrl: e.target.value } : x))
                          )
                        }
                        className="flex-1 px-2 py-1 text-xs border rounded bg-white"
                      >
                        <option value="">Default / Product Gallery</option>
                        {images.map((img, iIdx) => (
                          <option key={img.cloudinaryPublicId} value={img.secureUrl}>
                            Photo #{iIdx + 1}: {img.altText || img.cloudinaryPublicId}
                          </option>
                        ))}
                      </select>
                    </div>
                    <label className="inline-flex items-center gap-1.5 text-[11px]">
                      <input
                        type="checkbox"
                        checked={v.isActive}
                        onChange={(e) =>
                          setVariants((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, isActive: e.target.checked } : x
                            )
                          )
                        }
                      />
                      Active Option
                    </label>
                    <button
                      type="button"
                      disabled={variants.length <= 1}
                      onClick={() => setVariants((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-xs text-red-600 disabled:opacity-30"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Images */}
            <div className="space-y-2 border-t pt-3">
              <span className="text-xs font-semibold uppercase text-slate-600 block">
                Product Images (Cloudinary Signed Upload, Ordering &amp; Alt Text)
              </span>
              <div className="flex flex-wrap gap-2 items-center">
                <label className="inline-flex items-center gap-2 px-3 py-1.5 border border-slate-300 rounded-lg text-xs cursor-pointer hover:bg-slate-50">
                  <Upload className="w-3.5 h-3.5" /> Upload to Cloudinary
                  <input
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    onChange={(e) => handleCloudinaryUpload(e.target.files)}
                    className="hidden"
                  />
                </label>
                <div className="flex gap-2 flex-1 min-w-[240px]">
                  <input
                    value={manualImageUrl}
                    onChange={(e) => setManualImageUrl(e.target.value)}
                    placeholder="https://res.cloudinary.com/... or /images/products/..."
                    className="flex-1 px-2.5 py-1.5 text-xs border rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={addManualImage}
                    className="px-3 py-1.5 text-xs border rounded-lg bg-slate-50"
                  >
                    Add URL
                  </button>
                </div>
              </div>
              {images.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                  {images.map((img, idx) => (
                    <div
                      key={img.cloudinaryPublicId}
                      className="border rounded-lg overflow-hidden bg-slate-50 flex flex-col"
                    >
                      <div className="relative aspect-[4/5] bg-slate-100">
                        <img
                          src={buildCloudinaryUrl(img.secureUrl, 400)}
                          alt={img.altText}
                          className="w-full h-full object-cover"
                        />
                        {idx === 0 ? (
                          <span className="absolute top-1 left-1 bg-[#2C1810] text-white text-[9px] px-1.5 py-0.5 rounded">
                            Primary
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setImages((prev) => {
                                const picked = prev[idx];
                                if (!picked) return prev;
                                return [picked, ...prev.filter((_, i) => i !== idx)];
                              })
                            }
                            className="absolute top-1 left-1 bg-white/90 text-[9px] px-1.5 py-0.5 rounded text-slate-800 hover:bg-white"
                          >
                            Set Primary
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                          aria-label="Remove product image"
                          className="absolute top-1 right-1 bg-white/90 rounded p-0.5 text-red-700"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                      <input
                        value={img.altText}
                        onChange={(e) =>
                          setImages((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, altText: e.target.value } : x
                            )
                          )
                        }
                        placeholder="Image alt text..."
                        className="px-2 py-1 text-[11px] border-t bg-white"
                      />
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t pt-3">
              <div>
                <label className="block text-xs font-medium mb-1">SEO Title (Optional)</label>
                <input
                  value={seoTitle}
                  onChange={(e) => setSeoTitle(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">SEO Description (Optional)</label>
                <input
                  value={seoDescription}
                  onChange={(e) => setSeoDescription(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs border rounded-lg"
                />
              </div>
            </div>

            <div className="flex items-center gap-6 border-t pt-3 text-sm">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                Active on Storefront
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                />
                <Star className="w-3.5 h-3.5 text-[#A67C52]" />
                Featured Piece
              </label>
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
                {saving ? "Saving..." : "Save Product"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
