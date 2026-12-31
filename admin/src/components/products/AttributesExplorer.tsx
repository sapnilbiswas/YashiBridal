"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Badge, Card, CardContent, CardHeader, CardTitle, Input, PageHeader } from "../ui";

interface AttributeGroup {
  title: string;
  key: string;
  items: Array<{ name: string; count: number }>;
}

export function AttributesExplorer({
  totalProducts,
  groups,
}: {
  totalProducts: number;
  groups: AttributeGroup[];
}) {
  const [filter, setFilter] = useState("");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Catalogue Taxonomy"
        title="Product Attributes & Vocabulary"
        description={`Controlled fashion vocabulary across ${totalProducts} active catalogue products used for faceted storefront filters and natural-language search.`}
        actions={
          <Link
            href="/products"
            className="inline-flex items-center h-9 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#13161D] text-xs font-medium hover:bg-slate-50"
          >
            Edit Product Attributes →
          </Link>
        }
      />

      <div className="max-w-sm">
        <Input
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter fabrics, embroidery, occasions..."
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {groups.map((grp) => {
          const visible = grp.items.filter(
            (i) => !filter.trim() || i.name.toLowerCase().includes(filter.toLowerCase())
          );
          return (
            <Card key={grp.key} className="h-full">
              <CardHeader>
                <CardTitle>{grp.title}</CardTitle>
                <Badge variant="neutral">{visible.length}</Badge>
              </CardHeader>
              <CardContent className="space-y-1.5 max-h-80 overflow-y-auto">
                {visible.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between py-1.5 px-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/40 text-xs"
                  >
                    <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {item.name}
                    </span>
                    <Badge variant={item.count > 0 ? "gold" : "neutral"}>
                      {item.count} pieces
                    </Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
