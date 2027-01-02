"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  createColumnHelper,
} from "@tanstack/react-table";
import {
  Plus,
  Pencil,
  Archive,
  LayoutGrid,
  List,
  SlidersHorizontal,
  ArrowUpDown,
  ExternalLink,
} from "lucide-react";
import { buildCloudinaryUrl, formatINR } from "@repo/utils";
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  Input,
  PageHeader,
  Pagination,
  Select,
} from "../ui";
import { useAdminToast } from "../ui/Toast";

interface ProductRow {
  id: string;
  name: string;
  slug: string;
  basePricePaise: number;
  originalPricePaise: number | null;
  categoryId: string;
  category: { id: string; name: string };
  primaryColorHex?: string | null;
  primaryShade?: string | null;
  isActive: boolean;
  isFeatured: boolean;
  images: Array<{
    id: string;
    secureUrl: string;
    altText: string;
  }>;
  _count: { variants: number };
}

interface ColumnVisibility {
  category: boolean;
  swatch: boolean;
  price: boolean;
  variants: boolean;
  status: boolean;
  featured: boolean;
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
  categories: Array<{ id: string; name: string }>;
  collections: Array<{ id: string; name: string }>;
  storefrontUrl: string;
}) {
  const { pushToast } = useAdminToast();
  const [products, setProducts] = useState<ProductRow[]>(initialProducts);
  const [totalCount, setTotalCount] = useState(total);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(initialTotalPages);

  const isFirstSyncRef = useRef(true);

  useEffect(() => {
    if (isFirstSyncRef.current) {
      isFirstSyncRef.current = false;
      return;
    }
    setProducts(initialProducts);
    setTotalCount(total);
    setTotalPages(initialTotalPages);
    setSearch("");
    setStatusFilter("ALL");
    setCategoryFilter("");
    setCollectionFilter("");
    setSort("updated_desc");
    setPage(1);
    setSelectedIds([]);
  }, [initialProducts, total, initialTotalPages]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [collectionFilter, setCollectionFilter] = useState("");
  const [sort, setSort] = useState<"updated_desc" | "price_asc" | "price_desc" | "name_asc">(
    "updated_desc"
  );
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [colsOpen, setColsOpen] = useState(false);
  const [visibleCols, setVisibleCols] = useState<ColumnVisibility>({
    category: true,
    swatch: true,
    price: true,
    variants: true,
    status: true,
    featured: true,
  });
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  const refreshList = async (
    q = search,
    st = statusFilter,
    catId = categoryFilter,
    colId = collectionFilter,
    nextSort = sort,
    targetPage = page
  ) => {
    const params = new URLSearchParams();
    if (q) params.set("search", q);
    if (st) params.set("status", st);
    if (catId) params.set("categoryId", catId);
    if (colId) params.set("collectionId", colId);
    if (nextSort) params.set("sort", nextSort);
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

  const toggleActive = async (row: ProductRow) => {
    const res = await fetch(`/api/products/${row.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !row.isActive }),
    });
    if (res.ok) {
      await refreshList();
      pushToast("success", `Product ${!row.isActive ? "published" : "moved to draft"}.`);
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
      pushToast("success", `Product ${!row.isFeatured ? "marked featured" : "unfeatured"}.`);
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
      const count = selectedIds.length;
      setSelectedIds([]);
      await refreshList();
      pushToast("success", `Updated ${count} product(s) & revalidated storefront.`);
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
      pushToast("success", "Product archived.");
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
        header: () => (
          <button
            type="button"
            onClick={() => {
              const next = sort === "name_asc" ? "updated_desc" : "name_asc";
              setSort(next);
              void refreshList(search, statusFilter, categoryFilter, collectionFilter, next, 1);
            }}
            className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
          >
            Product <ArrowUpDown className="w-3 h-3" />
          </button>
        ),
        cell: (info) => {
          const row = info.row.original;
          return (
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-12 bg-slate-100 dark:bg-slate-800 rounded-md overflow-hidden shrink-0 border border-slate-200 dark:border-slate-700">
                {row.images[0] ? (
                  <img
                    src={buildCloudinaryUrl(row.images[0].secureUrl, 400)}
                    alt={row.name}
                    className="w-full h-full object-cover"
                  />
                ) : null}
              </div>
              <div className="min-w-0">
                <Link
                  href={`/products/${row.id}`}
                  className="font-medium text-slate-900 dark:text-slate-100 hover:text-[#A67C52] truncate block max-w-[240px]"
                >
                  {row.name}
                </Link>
                <p className="text-[11px] text-slate-500 truncate">/{row.slug}</p>
              </div>
            </div>
          );
        },
      }),
      ...(visibleCols.category
        ? [
            columnHelper.accessor((row) => row.category.name, {
              id: "category",
              header: "Category",
              cell: (info) => (
                <span className="text-xs text-slate-600 dark:text-slate-300">
                  {info.getValue()}
                </span>
              ),
            }),
          ]
        : []),
      ...(visibleCols.swatch
        ? [
            columnHelper.display({
              id: "swatch",
              header: "Shade",
              cell: (info) => {
                const row = info.row.original;
                return row.primaryColorHex || row.primaryShade ? (
                  <div className="inline-flex items-center gap-1.5 text-xs">
                    {row.primaryColorHex ? (
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-slate-300 dark:border-slate-600 shrink-0"
                        style={{ backgroundColor: row.primaryColorHex }}
                      />
                    ) : null}
                    <span className="text-slate-600 dark:text-slate-300 truncate max-w-[110px]">
                      {row.primaryShade || row.primaryColorHex}
                    </span>
                  </div>
                ) : (
                  <span className="text-xs text-slate-400">—</span>
                );
              },
            }),
          ]
        : []),
      ...(visibleCols.price
        ? [
            columnHelper.accessor("basePricePaise", {
              header: () => (
                <button
                  type="button"
                  onClick={() => {
                    const next = sort === "price_asc" ? "price_desc" : "price_asc";
                    setSort(next);
                    void refreshList(search, statusFilter, categoryFilter, collectionFilter, next, 1);
                  }}
                  className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                >
                  Price <ArrowUpDown className="w-3 h-3" />
                </button>
              ),
              cell: (info) => (
                <span className="font-medium text-slate-900 dark:text-white">
                  {formatINR(info.getValue())}
                </span>
              ),
            }),
          ]
        : []),
      ...(visibleCols.variants
        ? [
            columnHelper.accessor((row) => row._count.variants, {
              id: "variants",
              header: "Options",
              cell: (info) => (
                <span className="text-xs text-slate-500">{info.getValue()}</span>
              ),
            }),
          ]
        : []),
      ...(visibleCols.status
        ? [
            columnHelper.accessor("isActive", {
              header: "Status",
              cell: (info) => {
                const row = info.row.original;
                return (
                  <button type="button" onClick={() => void toggleActive(row)}>
                    <Badge variant={row.isActive ? "success" : "neutral"}>
                      {row.isActive ? "Active" : "Draft"}
                    </Badge>
                  </button>
                );
              },
            }),
          ]
        : []),
      ...(visibleCols.featured
        ? [
            columnHelper.accessor("isFeatured", {
              header: "Featured",
              cell: (info) => {
                const row = info.row.original;
                return (
                  <button type="button" onClick={() => void toggleFeatured(row)}>
                    <Badge variant={row.isFeatured ? "gold" : "neutral"}>
                      {row.isFeatured ? "Featured" : "Standard"}
                    </Badge>
                  </button>
                );
              },
            }),
          ]
        : []),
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
                className="p-1.5 text-slate-500 hover:text-[#A67C52]"
                aria-label={`Preview ${row.name}`}
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <Link
                href={`/products/${row.id}`}
                className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                aria-label={`Edit ${row.name}`}
              >
                <Pencil className="w-3.5 h-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => void handleArchive(row)}
                className="p-1.5 text-slate-500 hover:text-red-600"
                aria-label={`Archive ${row.name}`}
              >
                <Archive className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        },
      }),
    ],
    [
      storefrontUrl,
      products,
      selectedIds,
      visibleCols,
      sort,
      search,
      statusFilter,
      categoryFilter,
      collectionFilter,
    ]
  );

  const table = useReactTable({
    data: products,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Catalogue"
        title={`Products (${totalCount})`}
        description="Curate couture ensembles, option photos, pricing, and search attributes. Inventory quantities are excluded."
        actions={
          <>
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#13161D] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-label="Table view"
                className={`p-1.5 rounded-md ${
                  viewMode === "table"
                    ? "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white"
                    : "text-slate-400"
                }`}
              >
                <List className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                aria-label="Grid view"
                className={`p-1.5 rounded-md ${
                  viewMode === "grid"
                    ? "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white"
                    : "text-slate-400"
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>

            <div className="relative">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setColsOpen((v) => !v)}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" /> Columns
              </Button>
              {colsOpen ? (
                <div className="absolute right-0 mt-2 w-48 p-2.5 bg-white dark:bg-[#13161D] border border-slate-200 dark:border-[#232936] rounded-xl shadow-xl z-30 space-y-1.5 text-xs">
                  {(
                    [
                      ["category", "Category"],
                      ["swatch", "Colour Shade"],
                      ["price", "Price"],
                      ["variants", "Options"],
                      ["status", "Status"],
                      ["featured", "Featured"],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="flex items-center gap-2 px-1 py-0.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={visibleCols[key]}
                        onChange={(e) =>
                          setVisibleCols((prev) => ({ ...prev, [key]: e.target.checked }))
                        }
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              ) : null}
            </div>

            <Link
              href="/products/new"
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#2C1810] dark:bg-[#C8A074] text-white dark:text-[#0B0D11] text-xs font-medium hover:opacity-95"
            >
              <Plus className="w-3.5 h-3.5" /> Add Product
            </Link>
          </>
        }
      />

      {/* Filter Bar */}
      <Card>
        <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <Input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              void refreshList(e.target.value, statusFilter, categoryFilter, collectionFilter, sort, 1);
            }}
            placeholder="Search name or slug..."
          />
          <Select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              void refreshList(search, statusFilter, e.target.value, collectionFilter, sort, 1);
            }}
            aria-label="Filter by category"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </Select>
          <Select
            value={collectionFilter}
            onChange={(e) => {
              setCollectionFilter(e.target.value);
              void refreshList(search, statusFilter, categoryFilter, e.target.value, sort, 1);
            }}
            aria-label="Filter by collection"
          >
            <option value="">All Collections</option>
            {collections.map((col) => (
              <option key={col.id} value={col.id}>
                {col.name}
              </option>
            ))}
          </Select>
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              void refreshList(search, e.target.value, categoryFilter, collectionFilter, sort, 1);
            }}
            aria-label="Filter by status"
          >
            <option value="ALL">All Non-Archived</option>
            <option value="ACTIVE">Published Only</option>
            <option value="INACTIVE">Drafts Only</option>
            <option value="ARCHIVED">Archived</option>
          </Select>
          <Select
            value={sort}
            onChange={(e) => {
              const nextSort = e.target.value as typeof sort;
              setSort(nextSort);
              void refreshList(search, statusFilter, categoryFilter, collectionFilter, nextSort, 1);
            }}
            aria-label="Sort products"
          >
            <option value="updated_desc">Recently Updated</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="name_asc">Name: A to Z</option>
          </Select>
        </div>
      </Card>

      {selectedIds.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F5EFE6] dark:bg-[#C8A074]/15 border border-[#E5D3B8] dark:border-[#C8A074]/30 px-4 py-2.5 rounded-xl text-xs">
          <span className="font-semibold">{selectedIds.length} piece(s) selected</span>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="primary" disabled={bulkBusy} onClick={() => void handleBulkPatch({ isActive: true })}>
              Publish
            </Button>
            <Button size="sm" variant="outline" disabled={bulkBusy} onClick={() => void handleBulkPatch({ isActive: false })}>
              Set Draft
            </Button>
            <Button size="sm" variant="outline" disabled={bulkBusy} onClick={() => void handleBulkPatch({ isFeatured: true })}>
              Mark Featured
            </Button>
            <Button size="sm" variant="ghost" disabled={bulkBusy} onClick={() => void handleBulkPatch({ isFeatured: false })}>
              Unfeature
            </Button>
          </div>
        </div>
      ) : null}

      {products.length === 0 ? (
        <EmptyState
          title="No matching products"
          description="Try clearing search filters or add a new couture ensemble."
          action={
            <Link
              href="/products/new"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2C1810] text-white text-xs font-medium"
            >
              <Plus className="w-3.5 h-3.5" /> Add Product
            </Link>
          }
        />
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {products.map((row) => (
            <Card key={row.id} className="overflow-hidden flex flex-col">
              <div className="aspect-[4/5] bg-slate-100 dark:bg-slate-900 relative">
                {row.images[0] ? (
                  <img
                    src={buildCloudinaryUrl(row.images[0].secureUrl, 400)}
                    alt={row.name}
                    className="w-full h-full object-cover"
                  />
                ) : null}
                <div className="absolute top-2 left-2 flex gap-1.5">
                  <Badge variant={row.isActive ? "success" : "neutral"}>
                    {row.isActive ? "Active" : "Draft"}
                  </Badge>
                  {row.isFeatured ? <Badge variant="gold">Featured</Badge> : null}
                </div>
              </div>
              <CardContent className="p-3.5 space-y-2 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-[11px] text-slate-500">{row.category.name}</p>
                  <Link
                    href={`/products/${row.id}`}
                    className="font-semibold text-sm hover:text-[#A67C52] line-clamp-1"
                  >
                    {row.name}
                  </Link>
                  <p className="text-sm font-medium mt-1">{formatINR(row.basePricePaise)}</p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-[#232936]">
                  <Link
                    href={`/products/${row.id}`}
                    className="text-xs font-medium text-[#A67C52] hover:underline"
                  >
                    Edit Piece
                  </Link>
                  <a
                    href={`${storefrontUrl}/products/${row.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-slate-500 hover:underline"
                  >
                    Preview
                  </a>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <>
          {/* Desktop & Tablet Data Table */}
          <Card className="hidden md:block overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 dark:bg-[#0F1218] border-b border-slate-200 dark:border-[#232936] text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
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
                <tbody className="divide-y divide-slate-100 dark:divide-[#232936]">
                  {table.getRowModel().rows.map((row) => (
                    <tr
                      key={row.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors"
                    >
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
          </Card>

          {/* Mobile Responsive Card List (320px–767px) */}
          <div className="md:hidden space-y-3">
            {products.map((row) => (
              <Card key={row.id} className="p-3.5 space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-14 h-16 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0 border border-slate-200 dark:border-slate-700">
                    {row.images[0] ? (
                      <img
                        src={buildCloudinaryUrl(row.images[0].secureUrl, 400)}
                        alt={row.name}
                        className="w-full h-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/products/${row.id}`}
                      className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-1"
                    >
                      {row.name}
                    </Link>
                    <p className="text-xs text-slate-500 mt-0.5">{row.category.name}</p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                      <span className="text-xs font-semibold">{formatINR(row.basePricePaise)}</span>
                      <Badge variant={row.isActive ? "success" : "neutral"}>
                        {row.isActive ? "Active" : "Draft"}
                      </Badge>
                      {row.isFeatured ? <Badge variant="gold">Featured</Badge> : null}
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-[#232936] text-xs">
                  <Link
                    href={`/products/${row.id}`}
                    className="inline-flex items-center gap-1 font-medium text-[#A67C52]"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit Piece
                  </Link>
                  <div className="flex items-center gap-3">
                    <a
                      href={`${storefrontUrl}/products/${row.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-slate-500"
                    >
                      Preview
                    </a>
                    <button
                      type="button"
                      onClick={() => void handleArchive(row)}
                      className="text-red-600"
                    >
                      Archive
                    </button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}

      <Pagination
        page={page}
        totalPages={totalPages}
        totalItems={totalCount}
        onPageChange={(nextPage) =>
          void refreshList(search, statusFilter, categoryFilter, collectionFilter, sort, nextPage)
        }
      />
    </div>
  );
}
