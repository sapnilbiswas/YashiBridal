"use client";

import React, { useState } from "react";
import { Plus, ShieldCheck } from "lucide-react";
import type { AdminRole } from "@repo/types";
import { Badge, Button, Card, Input, Modal, PageHeader, Select } from "../ui";
import { useAdminToast } from "../ui/Toast";

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  isActive: boolean;
  createdAt: string;
}

const ROLES: AdminRole[] = ["SUPER_ADMIN", "ADMIN", "CATALOG_MANAGER", "CAMPAIGN_MANAGER", "ANALYST"];

export function UsersManager({
  currentUserId,
  initialUsers,
}: {
  currentUserId: string;
  initialUsers: AdminUserRow[];
}) {
  const { pushToast } = useAdminToast();
  const [users, setUsers] = useState(initialUsers);
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<AdminRole>("CATALOG_MANAGER");
  const [saving, setSaving] = useState(false);

  const reload = async () => {
    const res = await fetch("/api/users");
    if (res.ok) {
      const json = (await res.json()) as { items: AdminUserRow[] };
      setUsers(json.items);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, role }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        pushToast("error", json.error?.message || "Failed to create admin user");
        return;
      }
      setModalOpen(false);
      setName("");
      setEmail("");
      setPassword("");
      pushToast("success", "Administrator provisioned.");
      await reload();
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (id: string, patch: { role?: AdminRole; isActive?: boolean }) => {
    const res = await fetch(`/api/users/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const json = (await res.json()) as { error?: { message?: string } };
    if (!res.ok) {
      pushToast("error", json.error?.message || "Failed to update user");
      return;
    }
    pushToast("success", "User permissions updated.");
    await reload();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Administration"
        title={`User Management (${users.length})`}
        description="Provision staff credentials and enforce least-privilege RBAC roles across catalogue, marketing, and analytics."
        actions={
          <Button type="button" onClick={() => setModalOpen(true)}>
            <Plus className="w-4 h-4" /> Add Staff Admin
          </Button>
        }
      />

      <Card className="hidden md:block overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-[#0F1218] border-b border-slate-200 dark:border-[#232936] text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Administrator</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Access</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#232936]">
              {users.map((u) => {
                const isSelf = u.id === currentUserId;
                return (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-medium">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-[#A67C52]" />
                        <span>{u.name}</span>
                        {isSelf ? <Badge variant="gold">You</Badge> : null}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{u.email}</td>
                    <td className="px-4 py-3">
                      <Select
                        disabled={isSelf}
                        value={u.role}
                        onChange={(e) =>
                          void handleUpdate(u.id, { role: e.target.value as AdminRole })
                        }
                        className="h-8 text-xs w-48"
                        aria-label={`Role for ${u.email}`}
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </Select>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={u.isActive ? "success" : "danger"}>
                        {u.isActive ? "Active" : "Suspended"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isSelf}
                        onClick={() => void handleUpdate(u.id, { isActive: !u.isActive })}
                      >
                        {u.isActive ? "Suspend" : "Activate"}
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Mobile Cards (< md) */}
      <div className="md:hidden space-y-3">
        {users.map((u) => {
          const isSelf = u.id === currentUserId;
          return (
            <Card key={u.id} className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">{u.name}</p>
                  <p className="text-xs text-slate-500 truncate">{u.email}</p>
                </div>
                <Badge variant={u.isActive ? "success" : "danger"}>
                  {u.isActive ? "Active" : "Suspended"}
                </Badge>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-[#232936]">
                <Select
                  disabled={isSelf}
                  value={u.role}
                  onChange={(e) =>
                    void handleUpdate(u.id, { role: e.target.value as AdminRole })
                  }
                  className="h-8 text-xs flex-1"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </Select>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isSelf}
                  onClick={() => void handleUpdate(u.id, { isActive: !u.isActive })}
                >
                  {u.isActive ? "Suspend" : "Activate"}
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Provision Staff Admin">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Full Name *</label>
            <Input required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Email Address *</label>
            <Input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              Initial Password (min 12 chars) *
            </label>
            <Input
              required
              minLength={12}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Role *</label>
            <Select value={role} onChange={(e) => setRole(e.target.value as AdminRole)}>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Provision Account
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
