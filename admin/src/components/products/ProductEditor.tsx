"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ExternalLink,
  Plus,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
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
import { uploadFilesToCloudinary } from "../../lib/cloudinary-upload";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Textarea } from "../ui";
import { useAdminToast } from "../ui/Toast";

export interface ProductEditorInitialData {
  id: string;
  name: string;
  slug: string;
  shortDescription: string;
  fullDescription: string;
  basePricePaise: number;
  originalPricePaise: number | null;
  categoryId: string;
  collectionIds: string[];
  attributes: Record<string, string>;
  isActive: boolean;
  isFeatured: boolean;
  isNewArrival: boolean;
  primaryColorFamily: string | null;
  primaryShade: string | null;
  primaryColorHex: string | null;
  secondaryShade: string | null;
  secondaryColorHex: string | null;
  metallicAccent: string | null;
  isDualTone: boolean;
  isMulticolour: boolean;
  paletteTone: string | null;
  fabrics: string[];
  embroideryTechniques: string[];
  occasions: string[];
  styles: string[];
  motifs: string[];
  embellishmentLevel: string | null;
  silhouette: string | null;
  neckline: string | null;
  sleeveStyle: string | null;
  borderStyle: string | null;
  customizationAvailable: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  modelUrl: string;
  variants: Array<{
    name: string;
    sku: string;
    attributes: Record<string, string>;
    priceOverridePaise: number | null;
    isActive: boolean;
  }>;
  images: Array<{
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

export function ProductEditor({
  initialProduct,
  categories,
  collections,
  storefrontUrl,
}: {
  initialProduct?: ProductEditorInitialData;
  categories: Array<{ id: string; name: string }>;
  collections: Array<{ id: string; name: string }>;
  storefrontUrl: string;
}) {
  const router = useRouter();
  const { pushToast } = useAdminToast();
  const isEditing = Boolean(initialProduct);

  const editRevisionRef = useRef(0);
  const [dirty, setDirtyState] = useState(false);
  const setDirty = (nextDirty: boolean) => {
    if (nextDirty) {
      editRevisionRef.current += 1;
    }
    setDirtyState(nextDirty);
  };
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{
    completed: number;
    total: number;
  } | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [validationError, setValidationError] = useState("");
  const [attrFilter, setAttrFilter] = useState("");

  // Form states
  const [name, setName] = useState(initialProduct?.name ?? "");
  const [slug, setSlug] = useState(initialProduct?.slug ?? "");
  const [shortDescription, setShortDescription] = useState(
    initialProduct?.shortDescription ?? ""
  );
  const [fullDescription, setFullDescription] = useState(
    initialProduct?.fullDescription ?? ""
  );
  const [basePriceRupees, setBasePriceRupees] = useState(
    initialProduct ? String(paiseToRupees(initialProduct.basePricePaise)) : ""
  );
  const [originalPriceRupees, setOriginalPriceRupees] = useState(
    initialProduct?.originalPricePaise
      ? String(paiseToRupees(initialProduct.originalPricePaise))
      : ""
  );
  const [categoryId, setCategoryId] = useState(
    initialProduct?.categoryId ?? categories[0]?.id ?? ""
  );
  const [selectedCollections, setSelectedCollections] = useState<string[]>(
    initialProduct?.collectionIds ?? []
  );

  const [colorAttr, setColorAttr] = useState(initialProduct?.attributes?.Color ?? "");
  const [fabricAttr, setFabricAttr] = useState(initialProduct?.attributes?.Fabric ?? "");
  const [primaryColorFamily, setPrimaryColorFamily] = useState<string>(
    initialProduct?.primaryColorFamily ?? BRIDAL_COLOR_FAMILIES[0]
  );
  const [primaryShade, setPrimaryShade] = useState(initialProduct?.primaryShade ?? "");
  const [primaryColorHex, setPrimaryColorHex] = useState(
    initialProduct?.primaryColorHex ?? "#B21F28"
  );
  const [secondaryShade, setSecondaryShade] = useState(initialProduct?.secondaryShade ?? "");
  const [secondaryColorHex, setSecondaryColorHex] = useState(
    initialProduct?.secondaryColorHex ?? ""
  );
  const [metallicAccent, setMetallicAccent] = useState(initialProduct?.metallicAccent ?? "");
  const [isDualTone, setIsDualTone] = useState(Boolean(initialProduct?.isDualTone));
  const [isMulticolour, setIsMulticolour] = useState(Boolean(initialProduct?.isMulticolour));
  const [paletteTone, setPaletteTone] = useState(initialProduct?.paletteTone ?? "Jewel-Tone");

  const [selectedFabrics, setSelectedFabrics] = useState<string[]>(initialProduct?.fabrics ?? []);
  const [selectedCrafts, setSelectedCrafts] = useState<string[]>(
    initialProduct?.embroideryTechniques ?? []
  );
  const [selectedOccasions, setSelectedOccasions] = useState<string[]>(
    initialProduct?.occasions ?? ["Wedding"]
  );
  const [selectedStyles, setSelectedStyles] = useState<string[]>(
    initialProduct?.styles ?? ["Traditional"]
  );
  const [selectedMotifs, setSelectedMotifs] = useState<string[]>(initialProduct?.motifs ?? []);
  const [embellishmentLevel, setEmbellishmentLevel] = useState(
    initialProduct?.embellishmentLevel ?? "Heavy"
  );
  const [silhouette, setSilhouette] = useState(initialProduct?.silhouette ?? "");
  const [neckline, setNeckline] = useState(initialProduct?.neckline ?? "");
  const [sleeveStyle, setSleeveStyle] = useState(initialProduct?.sleeveStyle ?? "");
  const [borderStyle, setBorderStyle] = useState(initialProduct?.borderStyle ?? "");

  const [isActive, setIsActive] = useState(initialProduct?.isActive ?? true);
  const [isFeatured, setIsFeatured] = useState(initialProduct?.isFeatured ?? false);
  const [isNewArrival, setIsNewArrival] = useState(initialProduct?.isNewArrival ?? false);
  const [customizationAvailable, setCustomizationAvailable] = useState(
    initialProduct?.customizationAvailable ?? true
  );
  const [modelUrl, setModelUrl] = useState(initialProduct?.modelUrl ?? "");
  const [seoTitle, setSeoTitle] = useState(initialProduct?.seoTitle ?? "");
  const [seoDescription, setSeoDescription] = useState(initialProduct?.seoDescription ?? "");

  const [variants, setVariants] = useState<VariantDraft[]>(
    initialProduct && initialProduct.variants.length > 0
      ? initialProduct.variants.map((v) => ({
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
            name: "Standard Couture Fit",
            sku: "",
            color: "",
            size: "Custom Bespoke",
            imageUrl: "",
            isActive: true,
            priceOverrideRupees: "",
          },
        ]
  );

  const [images, setImages] = useState(initialProduct?.images ?? []);
  const [manualImageUrl, setManualImageUrl] = useState("");

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const markDirty = <T,>(setter: React.Dispatch<React.SetStateAction<T>>) => {
    return (val: React.SetStateAction<T>) => {
      setDirty(true);
      setter(val);
    };
  };

  const handleUploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0 || saving || uploading) return;
    setUploading(true);
    setUploadProgress({ completed: 0, total: files.length });
    try {
      const assets = await uploadFilesToCloudinary(files, {
        folder: "yashibridal/products",
        altTextFallback: name || "Yashi Bridal Couture",
        onProgress: (p) => setUploadProgress({ completed: p.completed, total: p.total }),
      });
      setDirty(true);
      setImages((prev) => [
        ...prev,
        ...assets.map((a, idx) => ({
          ...a,
          altText: name || "Yashi Bridal Couture",
          displayOrder: prev.length + idx,
          isPrimary: prev.length + idx === 0,
        })),
      ]);
      pushToast("success", `Uploaded ${assets.length} media file(s).`);
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      setUploadProgress(null);
    }
  };

  const addManualImage = () => {
    const trimmed = manualImageUrl.trim();
    if (!trimmed) return;
    setDirty(true);
    setImages((prev) => [
      ...prev,
      {
        cloudinaryPublicId: `manual/${Date.now()}-${prev.length}`,
        secureUrl: trimmed,
        width: 1200,
        height: 1500,
        format: "jpg",
        fileSizeBytes: 50000,
        altText: name || "Product image",
        displayOrder: prev.length,
        isPrimary: prev.length === 0,
      },
    ]);
    setManualImageUrl("");
  };

  const saveProduct = async (publishOverride?: boolean) => {
    setValidationError("");
    const baseNum = Number(basePriceRupees);
    if (!name.trim() || name.trim().length < 2) {
      setValidationError("Product name must be at least 2 characters.");
      return;
    }
    if (!shortDescription.trim() || shortDescription.trim().length < 5) {
      setValidationError("Short description must be at least 5 characters.");
      return;
    }
    if (!fullDescription.trim() || fullDescription.trim().length < 10) {
      setValidationError("Full description must be at least 10 characters.");
      return;
    }
    if (!basePriceRupees || Number.isNaN(baseNum) || baseNum <= 0) {
      setValidationError("Base price must be greater than ₹0.");
      return;
    }

    const nextActive = publishOverride !== undefined ? publishOverride : isActive;
    const submittedRevision = editRevisionRef.current;
    setIsActive(nextActive);
    setSaving(true);

    try {
      const payload = {
        name: name.trim(),
        slug: slug || slugify(name),
        shortDescription: shortDescription.trim(),
        fullDescription: fullDescription.trim(),
        basePricePaise: rupeesToPaise(baseNum),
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
        isActive: nextActive,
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
          name: v.name.trim() || `Option ${idx + 1}`,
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

      const res = await fetch(
        isEditing ? `/api/products/${initialProduct!.id}` : "/api/products",
        {
          method: isEditing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
        const msg = err.error?.message || "Failed to save product";
        setValidationError(msg);
        pushToast("error", msg);
        return;
      }

      await res.json().catch(() => null);
      if (editRevisionRef.current !== submittedRevision) {
        pushToast(
          "info",
          "Saved previous snapshot — new edits were made during save, so the editor remained open."
        );
        router.refresh();
        return;
      }
      setDirty(false);
      pushToast(
        "success",
        isEditing
          ? nextActive
            ? "Product updated & published."
            : "Product changes saved as draft."
          : nextActive
            ? "Product created & published."
            : "Product draft created."
      );
      router.push("/products");
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  const discountPct = useMemo(() => {
    const base = Number(basePriceRupees);
    const orig = Number(originalPriceRupees);
    if (!base || !orig || orig <= base) return null;
    return Math.round(((orig - base) / orig) * 100);
  }, [basePriceRupees, originalPriceRupees]);

  const filterMatches = (opt: string) =>
    !attrFilter.trim() || opt.toLowerCase().includes(attrFilter.toLowerCase());

  return (
    <div className="space-y-5 pb-16">
      {/* Sticky Top Save Bar */}
      <div className="sticky top-14 z-20 -mx-3 sm:-mx-5 lg:-mx-7 px-3 sm:px-5 lg:px-7 py-3 bg-[#F6F7F9]/95 dark:bg-[#0B0D11]/95 backdrop-blur-md border-b border-slate-200 dark:border-[#232936] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/products"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Products
          </Link>
          <span className="text-slate-300 dark:text-slate-700">/</span>
          <h1 className="text-sm sm:text-base font-semibold truncate">
            {isEditing ? name || "Edit Product" : "New Couture Piece"}
          </h1>
          {dirty ? <Badge variant="warning">Unsaved changes</Badge> : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isEditing && slug ? (
            <a
              href={`${storefrontUrl}/products/${slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#13161D] text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Preview
            </a>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={saving || uploading}
            onClick={() => void saveProduct(false)}
          >
            Save Draft
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={uploading}
            loading={saving}
            onClick={() => void saveProduct(true)}
          >
            <Check className="w-3.5 h-3.5" /> {isEditing ? "Save & Publish" : "Publish Piece"}
          </Button>
        </div>
      </div>

      {validationError ? (
        <div
          role="alert"
          className="p-3.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300"
        >
          {validationError}
        </div>
      ) : null}

      {/* Two-Column Shopify-Style Editor Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Main Column */}
        <div className="lg:col-span-8 space-y-5">
          {/* 1. Product Information */}
          <Card>
            <CardHeader>
              <CardTitle>Product Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Product Name *</label>
                  <Input
                    required
                    value={name}
                    onChange={(e) => {
                      markDirty(setName)(e.target.value);
                      if (!isEditing) setSlug(slugify(e.target.value));
                    }}
                    placeholder="Maharani Crimson Zardozi Lehenga"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">URL Slug *</label>
                  <Input
                    required
                    value={slug}
                    onChange={(e) => markDirty(setSlug)(slugify(e.target.value))}
                    placeholder="maharani-crimson-zardozi-lehenga"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Short Description *</label>
                <Input
                  required
                  value={shortDescription}
                  onChange={(e) => markDirty(setShortDescription)(e.target.value)}
                  placeholder="Concise one-line couture summary for cards and social shares"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Full Editorial Description *</label>
                <Textarea
                  required
                  rows={4}
                  value={fullDescription}
                  onChange={(e) => markDirty(setFullDescription)(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-medium mb-1">Silhouette</label>
                  <Input
                    value={silhouette}
                    onChange={(e) => markDirty(setSilhouette)(e.target.value)}
                    placeholder="24-Kali Lehenga"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Neckline</label>
                  <Input
                    value={neckline}
                    onChange={(e) => markDirty(setNeckline)(e.target.value)}
                    placeholder="Sweetheart"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Sleeve Style</label>
                  <Input
                    value={sleeveStyle}
                    onChange={(e) => markDirty(setSleeveStyle)(e.target.value)}
                    placeholder="Full Sheer"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Border Style</label>
                  <Input
                    value={borderStyle}
                    onChange={(e) => markDirty(setBorderStyle)(e.target.value)}
                    placeholder="Scalloped Zari"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 2. Media Gallery (Drag-and-drop Cloudinary + Reordering) */}
          <Card>
            <CardHeader>
              <CardTitle>Image &amp; Video Gallery ({images.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!saving && !uploading) setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  if (!saving && !uploading) {
                    void handleUploadFiles(e.dataTransfer.files);
                  }
                }}
                className={`border-2 border-dashed rounded-xl p-5 text-center transition-colors ${
                  dragActive
                    ? "border-[#A67C52] bg-[#F5EFE6]/60 dark:bg-[#C8A074]/10"
                    : "border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-[#0F1218]"
                }`}
              >
                <Upload className="w-6 h-6 text-[#A67C52] mx-auto mb-2" />
                <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  Drag and drop product photos or showcase videos here
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5 mb-3">
                  Images are auto-optimized before concurrent upload · JPG, PNG, WebP, AVIF, MP4, WebM
                </p>
                {uploadProgress ? (
                  <div className="max-w-xs mx-auto mb-3 space-y-1">
                    <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className="h-full bg-[#A67C52] transition-all duration-200"
                        style={{
                          width: `${Math.max(12, Math.round((uploadProgress.completed / Math.max(1, uploadProgress.total)) * 100))}%`,
                        }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                      Uploaded {uploadProgress.completed} of {uploadProgress.total}
                    </p>
                  </div>
                ) : null}
                <label className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#13161D] text-xs font-medium cursor-pointer hover:bg-slate-50">
                  {uploading && uploadProgress
                    ? `Uploading (${uploadProgress.completed}/${uploadProgress.total})...`
                    : uploading
                      ? "Uploading..."
                      : "Select Files"}
                  <input
                    type="file"
                    multiple
                    disabled={uploading || saving}
                    accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm,video/quicktime"
                    onChange={(e) => {
                      void handleUploadFiles(e.target.files);
                      e.target.value = "";
                    }}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <Input
                  value={manualImageUrl}
                  onChange={(e) => setManualImageUrl(e.target.value)}
                  placeholder="Or paste Cloudinary / image URL..."
                />
                <Button type="button" variant="outline" onClick={addManualImage}>
                  Add URL
                </Button>
              </div>

              {images.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {images.map((img, idx) => (
                    <div
                      key={`${img.cloudinaryPublicId}-${idx}`}
                      className="border border-slate-200 dark:border-[#232936] rounded-lg overflow-hidden bg-slate-50 dark:bg-[#0F1218] flex flex-col"
                    >
                      <div className="relative aspect-[4/5] bg-slate-100 dark:bg-slate-900">
                        <img
                          src={buildCloudinaryUrl(img.secureUrl, 400)}
                          alt={img.altText}
                          className="w-full h-full object-cover"
                        />
                        {idx === 0 ? (
                          <span className="absolute top-1.5 left-1.5 bg-[#2C1810] text-white text-[10px] px-1.5 py-0.5 rounded font-medium">
                            Primary
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setDirty(true);
                              setImages((prev) => {
                                const picked = prev[idx];
                                if (!picked) return prev;
                                return [picked, ...prev.filter((_, i) => i !== idx)];
                              });
                            }}
                            className="absolute top-1.5 left-1.5 bg-white/90 text-slate-800 text-[10px] px-1.5 py-0.5 rounded hover:bg-white"
                          >
                            Make Primary
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setDirty(true);
                            setImages((prev) => prev.filter((_, i) => i !== idx));
                          }}
                          aria-label="Remove media"
                          className="absolute top-1.5 right-1.5 bg-white/90 text-red-700 p-1 rounded"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                      <input
                        value={img.altText}
                        onChange={(e) => {
                          setDirty(true);
                          setImages((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, altText: e.target.value } : x
                            )
                          );
                        }}
                        placeholder="Alt text..."
                        className="px-2 py-1.5 text-[11px] bg-white dark:bg-[#13161D] border-t border-slate-200 dark:border-[#232936]"
                      />
                    </div>
                  ))}
                </div>
              ) : null}
            </CardContent>
          </Card>

          {/* 3. Colours, Fabrics & Craftsmanship */}
          <details open className="group bg-white dark:bg-[#13161D] border border-slate-200/90 dark:border-[#232936] rounded-xl">
            <summary className="px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-[#232936] flex items-center justify-between cursor-pointer list-none font-semibold text-sm">
              <span>Colours, Shades, Fabrics &amp; Craftsmanship</span>
              <ChevronDown className="w-4 h-4 text-slate-400 transition-transform group-open:rotate-180" />
            </summary>
            <div className="p-4 sm:p-5 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Exotic Shade Preset</label>
                  <Select
                    value={primaryShade}
                    onChange={(e) => {
                      const def = BRIDAL_COLOR_TAXONOMY.find(
                        (d) => d.shadeName === e.target.value
                      );
                      markDirty(setPrimaryShade)(e.target.value);
                      if (def) {
                        setPrimaryColorFamily(def.colorFamily);
                        setPrimaryColorHex(def.hexPrimary);
                        setPaletteTone(def.paletteTone);
                        setIsDualTone(def.isDualTone);
                        setIsMulticolour(def.isMulticolour);
                      }
                    }}
                  >
                    <option value="">Custom Shade...</option>
                    {BRIDAL_COLOR_TAXONOMY.map((c) => (
                      <option key={c.slug} value={c.shadeName}>
                        {c.shadeName} ({c.colorFamily})
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Colour Family</label>
                  <Select
                    value={primaryColorFamily}
                    onChange={(e) => markDirty(setPrimaryColorFamily)(e.target.value)}
                  >
                    {BRIDAL_COLOR_FAMILIES.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Primary Swatch Hex</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={primaryColorHex}
                      onChange={(e) => markDirty(setPrimaryColorHex)(e.target.value)}
                      className="h-9 w-11 rounded border border-slate-200 dark:border-slate-700"
                    />
                    <Input
                      value={primaryColorHex}
                      onChange={(e) => markDirty(setPrimaryColorHex)(e.target.value)}
                      className="font-mono"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Color Label (Display)</label>
                  <Input
                    value={colorAttr}
                    onChange={(e) => {
                      markDirty(setColorAttr)(e.target.value);
                      const resolved = resolveColorDefinition(e.target.value);
                      if (!primaryShade) setPrimaryShade(resolved.shadeName);
                    }}
                    placeholder="Sindoori Crimson"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Secondary Shade (Dual-Tone)</label>
                  <Input
                    value={secondaryShade}
                    onChange={(e) => markDirty(setSecondaryShade)(e.target.value)}
                    placeholder="Antique Gold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Secondary Hex</label>
                  <Input
                    value={secondaryColorHex}
                    onChange={(e) => markDirty(setSecondaryColorHex)(e.target.value)}
                    placeholder="#C59B38"
                    className="font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Embellishment Level</label>
                  <Select
                    value={embellishmentLevel}
                    onChange={(e) => markDirty(setEmbellishmentLevel)(e.target.value)}
                  >
                    {BRIDAL_EMBELLISHMENT_LEVELS.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Palette Tone</label>
                  <Select
                    value={paletteTone}
                    onChange={(e) => markDirty(setPaletteTone)(e.target.value)}
                  >
                    {["Jewel-Tone", "Pastel", "Metallic", "Earthy", "Neutral"].map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Metallic Accent</label>
                  <Input
                    value={metallicAccent}
                    onChange={(e) => markDirty(setMetallicAccent)(e.target.value)}
                    placeholder="Antique Gold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Primary Fabric Label</label>
                  <Input
                    value={fabricAttr}
                    onChange={(e) => markDirty(setFabricAttr)(e.target.value)}
                    placeholder="Pure Raw Silk"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-5 text-xs pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isDualTone}
                    onChange={(e) => markDirty(setIsDualTone)(e.target.checked)}
                  />
                  Dual-Tone Ensemble
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isMulticolour}
                    onChange={(e) => markDirty(setIsMulticolour)(e.target.checked)}
                  />
                  Multicolour / Ombré
                </label>
              </div>

              <div className="border-t border-slate-100 dark:border-[#232936] pt-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Searchable Discovery Tags
                  </span>
                  <Input
                    type="search"
                    value={attrFilter}
                    onChange={(e) => setAttrFilter(e.target.value)}
                    placeholder="Filter attribute options..."
                    className="w-full sm:w-56 h-8 text-xs"
                  />
                </div>

                {[
                  { label: "Fabrics", options: BRIDAL_FABRICS, state: selectedFabrics, setter: setSelectedFabrics },
                  { label: "Embroidery & Craftsmanship", options: BRIDAL_EMBROIDERY_TECHNIQUES, state: selectedCrafts, setter: setSelectedCrafts },
                  { label: "Occasions", options: BRIDAL_OCCASIONS, state: selectedOccasions, setter: setSelectedOccasions },
                  { label: "Styles", options: BRIDAL_STYLES, state: selectedStyles, setter: setSelectedStyles },
                  { label: "Motifs", options: BRIDAL_MOTIFS, state: selectedMotifs, setter: setSelectedMotifs },
                ].map((group) => {
                  const visibleOpts = group.options.filter(filterMatches);
                  return (
                    <div key={group.label}>
                      <p className="text-[11px] font-medium text-slate-500 mb-1.5">
                        {group.label} ({group.state.length} selected)
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {visibleOpts.map((opt) => {
                          const active = group.state.includes(opt);
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => {
                                setDirty(true);
                                group.setter((prev) =>
                                  active ? prev.filter((x) => x !== opt) : [...prev, opt]
                                );
                              }}
                              className={`px-2.5 py-1 text-[11px] rounded-md border transition-colors ${
                                active
                                  ? "bg-[#2C1810] dark:bg-[#C8A074] text-white dark:text-[#0B0D11] border-transparent font-medium"
                                  : "bg-slate-50 dark:bg-[#0F1218] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400"
                              }`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </details>

          {/* 4. Variants & Customization (No Inventory) */}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Variants &amp; Option Photos ({variants.length})</CardTitle>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Configure options, bespoke sizing, prices, and linked photos. Inventory quantities
                  are intentionally excluded.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setDirty(true);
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
                  ]);
                }}
              >
                <Plus className="w-3.5 h-3.5" /> Add Option
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {variants.map((v, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-lg border border-slate-200 dark:border-[#232936] bg-slate-50/60 dark:bg-[#0F1218] space-y-2.5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                    <div className="lg:col-span-2">
                      <label className="block text-[10px] font-medium text-slate-500 mb-1">
                        Option Name *
                      </label>
                      <Input
                        required
                        value={v.name}
                        onChange={(e) => {
                          setDirty(true);
                          setVariants((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x))
                          );
                        }}
                        placeholder="Sindoori Crimson — Bespoke Sizing"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-medium text-slate-500 mb-1">SKU</label>
                      <Input
                        value={v.sku}
                        onChange={(e) => {
                          setDirty(true);
                          setVariants((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, sku: e.target.value } : x))
                          );
                        }}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-medium text-slate-500 mb-1">
                        Size / Fit
                      </label>
                      <Input
                        value={v.size}
                        onChange={(e) => {
                          setDirty(true);
                          setVariants((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, size: e.target.value } : x))
                          );
                        }}
                        placeholder="Custom / M"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-medium text-slate-500 mb-1">
                        Price Override (₹)
                      </label>
                      <Input
                        type="number"
                        value={v.priceOverrideRupees}
                        onChange={(e) => {
                          setDirty(true);
                          setVariants((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, priceOverrideRupees: e.target.value } : x
                            )
                          );
                        }}
                        placeholder={basePriceRupees || "Base"}
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs">
                    <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                      <span className="text-[11px] text-slate-500 shrink-0">Option Photo:</span>
                      <Select
                        value={v.imageUrl}
                        onChange={(e) => {
                          setDirty(true);
                          setVariants((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, imageUrl: e.target.value } : x))
                          );
                        }}
                        className="h-8 text-xs"
                      >
                        <option value="">Default Gallery</option>
                        {images.map((img, iIdx) => (
                          <option key={`${img.cloudinaryPublicId}-${iIdx}`} value={img.secureUrl}>
                            Photo #{iIdx + 1}: {img.altText || img.cloudinaryPublicId}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <label className="inline-flex items-center gap-1.5 text-xs">
                      <input
                        type="checkbox"
                        checked={v.isActive}
                        onChange={(e) => {
                          setDirty(true);
                          setVariants((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, isActive: e.target.checked } : x
                            )
                          );
                        }}
                      />
                      Active Option
                    </label>
                    <button
                      type="button"
                      disabled={variants.length <= 1}
                      onClick={() => {
                        setDirty(true);
                        setVariants((prev) => prev.filter((_, i) => i !== idx));
                      }}
                      className="inline-flex items-center gap-1 text-xs text-red-600 hover:underline disabled:opacity-30"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Remove
                    </button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* 5. SEO Metadata & Search Engine Preview */}
          <Card>
            <CardHeader>
              <CardTitle>Search Engine Optimization (SEO)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1">SEO Page Title</label>
                <Input
                  value={seoTitle}
                  onChange={(e) => markDirty(setSeoTitle)(e.target.value)}
                  placeholder={`${name || "Product Name"} | Yashi Bridal`}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">SEO Meta Description</label>
                <Textarea
                  rows={2}
                  value={seoDescription}
                  onChange={(e) => markDirty(setSeoDescription)(e.target.value)}
                  placeholder={shortDescription}
                />
              </div>
              <div className="p-3.5 rounded-lg border border-slate-200 dark:border-[#232936] bg-slate-50 dark:bg-[#0F1218] space-y-1">
                <p className="text-[10px] uppercase tracking-wider text-slate-400">
                  Google Search Snippet Preview
                </p>
                <p className="text-sm font-medium text-blue-700 dark:text-blue-400 truncate">
                  {seoTitle || `${name || "Yashi Bridal Couture Piece"} | Yashi Bridal`}
                </p>
                <p className="text-xs text-emerald-700 dark:text-emerald-400 truncate">
                  {storefrontUrl}/products/{slug || "piece-slug"}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                  {seoDescription ||
                    shortDescription ||
                    "Explore handcrafted bridal couture and order directly via WhatsApp."}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Contextual Sidebar */}
        <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-32">
          {/* Publication Settings */}
          <Card>
            <CardHeader>
              <CardTitle>Publication &amp; Badges</CardTitle>
              <Badge variant={isActive ? "success" : "neutral"}>
                {isActive ? "Published" : "Draft"}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-3 text-xs sm:text-sm">
              <label className="flex items-center justify-between py-1 cursor-pointer">
                <span>Visible on Storefront</span>
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => markDirty(setIsActive)(e.target.checked)}
                />
              </label>
              <label className="flex items-center justify-between py-1 cursor-pointer">
                <span className="inline-flex items-center gap-1.5">
                  <Star className="w-3.5 h-3.5 text-[#A67C52]" /> Featured Bridal Piece
                </span>
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => markDirty(setIsFeatured)(e.target.checked)}
                />
              </label>
              <label className="flex items-center justify-between py-1 cursor-pointer">
                <span>New Arrival Badge</span>
                <input
                  type="checkbox"
                  checked={isNewArrival}
                  onChange={(e) => markDirty(setIsNewArrival)(e.target.checked)}
                />
              </label>
              <label className="flex items-center justify-between py-1 cursor-pointer">
                <span>Bespoke Customization Available</span>
                <input
                  type="checkbox"
                  checked={customizationAvailable}
                  onChange={(e) => markDirty(setCustomizationAvailable)(e.target.checked)}
                />
              </label>
            </CardContent>
          </Card>

          {/* Pricing */}
          <Card>
            <CardHeader>
              <CardTitle>Pricing (INR)</CardTitle>
              {discountPct ? <Badge variant="gold">{discountPct}% Savings</Badge> : null}
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <label className="block text-xs font-medium mb-1">Base Price (₹) *</label>
                <Input
                  type="number"
                  step="0.01"
                  required
                  value={basePriceRupees}
                  onChange={(e) => markDirty(setBasePriceRupees)(e.target.value)}
                  placeholder="145000"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Original / Compare-at Price (₹)
                </label>
                <Input
                  type="number"
                  step="0.01"
                  value={originalPriceRupees}
                  onChange={(e) => markDirty(setOriginalPriceRupees)(e.target.value)}
                  placeholder="165000"
                />
              </div>
              {basePriceRupees && Number(basePriceRupees) > 0 ? (
                <p className="text-xs text-slate-500">
                  Storefront display:{" "}
                  <strong className="text-slate-900 dark:text-white">
                    {formatINR(rupeesToPaise(Number(basePriceRupees)))}
                  </strong>
                </p>
              ) : null}
            </CardContent>
          </Card>

          {/* Category & Collections */}
          <Card>
            <CardHeader>
              <CardTitle>Organization</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1">Category *</label>
                <Select
                  value={categoryId}
                  onChange={(e) => markDirty(setCategoryId)(e.target.value)}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">
                  Collections ({selectedCollections.length})
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {collections.map((col) => {
                    const checked = selectedCollections.includes(col.id);
                    return (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => {
                          setDirty(true);
                          setSelectedCollections((prev) =>
                            checked
                              ? prev.filter((id) => id !== col.id)
                              : [...prev, col.id]
                          );
                        }}
                        className={`px-2.5 py-1 text-xs rounded-full border transition-colors ${
                          checked
                            ? "bg-[#2C1810] dark:bg-[#C8A074] text-white dark:text-[#0B0D11] border-transparent font-medium"
                            : "bg-slate-50 dark:bg-[#0F1218] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                        }`}
                      >
                        {col.name}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  3D Showcase Model (.glb / .gltf)
                </label>
                <Input
                  value={modelUrl}
                  onChange={(e) => markDirty(setModelUrl)(e.target.value)}
                  placeholder="/models/bridal-medallion.glb"
                />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
