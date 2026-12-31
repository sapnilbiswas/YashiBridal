"use client";

import React, { useState } from "react";
import { Badge, Card, Input, PageHeader, Pagination, Select } from "../ui";

interface AuditLogRow {
  id: string;
  actorEmail: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

const RESOURCE_TYPES = [
  "Product",
  "Category",
  "Collection",
  "ProductImage",
  "Contact",
  "ContactSegment",
  "Campaign",
  "StoreSettings",
  "HomepageSection",
  "User",
];

export function AuditLogsClient({
  initialItems,
  initialTotal,
  initialTotalPages,
}: {
  initialItems: AuditLogRow[];
  initialTotal: number;
  initialTotalPages: number;
}) {
  const [items, setItems] = useState(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
  const [actionFilter, setActionFilter] = useState("");
  const [resourceFilter, setResourceFilter] = useState("");

  const loadPage = async (nextPage = 1, action = actionFilter, resType = resourceFilter) => {
    const params = new URLSearchParams({ page: String(nextPage), pageSize: "25" });
    if (action.trim()) params.set("action", action.trim());
    if (resType) params.set("resourceType", resType);
    const res = await fetch(`/api/audit-logs?${params.toString()}`);
    if (res.ok) {
      const json = (await res.json()) as {
        items: AuditLogRow[];
        total: number;
        page: number;
        totalPages: number;
      };
      setItems(json.items);
      setTotal(json.total);
      setPage(json.page);
      setTotalPages(json.totalPages);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Administration"
        title={`Administrative Audit Logs (${total})`}
        description="Immutable log of catalogue updates, contact imports/consent changes, campaign launches, and configuration edits."
      />

      <Card>
        <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            type="search"
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              void loadPage(1, e.target.value, resourceFilter);
            }}
            placeholder="Filter by action (e.g. PRODUCT_UPDATED, CAMPAIGN)..."
          />
          <Select
            value={resourceFilter}
            onChange={(e) => {
              setResourceFilter(e.target.value);
              void loadPage(1, actionFilter, e.target.value);
            }}
            aria-label="Filter by resource type"
          >
            <option value="">All Resource Types</option>
            {RESOURCE_TYPES.map((rt) => (
              <option key={rt} value={rt}>
                {rt}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      <Card className="hidden md:block overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-[#0F1218] border-b border-slate-200 dark:border-[#232936] text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Resource</th>
                <th className="px-4 py-3">Metadata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#232936] text-xs">
              {items.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-3 whitespace-nowrap text-slate-500">
                    {log.createdAt.replace("T", " ").slice(0, 19)}
                  </td>
                  <td className="px-4 py-3">{log.actorEmail ?? "System"}</td>
                  <td className="px-4 py-3 font-mono font-medium">{log.action}</td>
                  <td className="px-4 py-3">
                    <Badge variant="neutral">
                      {log.resourceType}
                      {log.resourceId ? ` · ${log.resourceId.slice(0, 8)}` : ""}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-slate-500 font-mono max-w-xs truncate">
                    {JSON.stringify(log.metadata)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="md:hidden space-y-2.5">
        {items.map((log) => (
          <Card key={log.id} className="p-3.5 space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono font-semibold truncate">{log.action}</span>
              <Badge variant="neutral">{log.resourceType}</Badge>
            </div>
            <p className="text-slate-500">
              {log.actorEmail ?? "System"} · {log.createdAt.replace("T", " ").slice(0, 16)}
            </p>
          </Card>
        ))}
      </div>

      <Pagination
        page={page}
        totalPages={totalPages}
        totalItems={total}
        onPageChange={(next) => void loadPage(next)}
      />
    </div>
  );
}
