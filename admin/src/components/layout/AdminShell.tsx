"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  FolderTree,
  Layers,
  Image as ImageIcon,
  Users,
  Filter,
  Megaphone,
  FileText,
  MessageSquare,
  BarChart3,
  Palette,
  Settings,
  ScrollText,
  Search,
  LogOut,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { signOut } from "@repo/auth/client";
import type { AdminRole } from "@repo/types";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/products", label: "Products", icon: Package },
  { href: "/categories", label: "Categories", icon: FolderTree },
  { href: "/collections", label: "Collections", icon: Layers },
  { href: "/media", label: "Media Library", icon: ImageIcon },
  { href: "/contacts", label: "Contacts", icon: Users },
  { href: "/segments", label: "Segments", icon: Filter },
  { href: "/campaigns", label: "WhatsApp Campaigns", icon: Megaphone },
  { href: "/templates", label: "Message Templates", icon: FileText },
  { href: "/messages", label: "Messages Inbox", icon: MessageSquare },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/search", label: "Search & Discovery", icon: Search },
  { href: "/appearance", label: "Appearance", icon: Palette },
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/audit-logs", label: "Audit Logs", icon: ScrollText },
] as const;

export function AdminShell({
  user,
  children,
}: {
  user: { name: string; email: string; role: AdminRole };
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await signOut();
    router.push("/login");
    router.refresh();
  };

  const activeNav = NAV_ITEMS.find(
    (item) => item.href === pathname || (item.href !== "/" && pathname.startsWith(item.href))
  );

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#1C1917] text-slate-200">
      <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
        {!collapsed ? (
          <Link href="/" className="flex flex-col leading-none">
            <span className="font-semibold tracking-wide text-white text-sm">
              Yashi Bridal <span className="text-[#E5C89B] font-normal">Admin</span>
            </span>
            <span className="text-[9px] uppercase tracking-[0.16em] text-slate-400 mt-0.5">
              by New Prem Nagar
            </span>
          </Link>
        ) : (
          <span className="mx-auto text-[#E5C89B] font-bold text-sm">YB</span>
        )}
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="hidden lg:inline-flex p-1.5 text-slate-400 hover:text-white rounded"
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
      </div>

      <nav aria-label="Admin navigation" className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              title={collapsed ? item.label : undefined}
              className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                active
                  ? "bg-[#A67C52] text-white font-medium"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {!collapsed ? <span className="truncate">{item.label}</span> : null}
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/10 space-y-2">
        {!collapsed ? (
          <div className="px-2">
            <p className="text-xs font-medium text-white truncate">{user.name}</p>
            <p className="text-[11px] text-slate-400 truncate">
              {user.role} · {user.email}
            </p>
          </div>
        ) : null}
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white"
        >
          <LogOut className="w-4 h-4" />
          {!collapsed ? <span>Sign Out</span> : null}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8FAFC]">
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? "w-16" : "w-64"
        }`}
      >
        <div className="sticky top-0 h-screen">{SidebarContent}</div>
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden bg-black/50 flex">
          <div className="w-64 h-full relative">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close sidebar"
              className="absolute top-4 right-3 z-10 p-1 text-slate-300"
            >
              <X className="w-5 h-5" />
            </button>
            {SidebarContent}
          </div>
        </div>
      ) : null}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 -ml-2 text-slate-700"
            >
              <Menu className="w-5 h-5" />
            </button>
            <nav aria-label="Breadcrumb" className="text-sm text-slate-500 flex items-center gap-2">
              <Link href="/" className="hover:text-slate-900">
                Admin
              </Link>
              {activeNav && activeNav.href !== "/" ? (
                <>
                  <span>/</span>
                  <span className="font-medium text-slate-900">{activeNav.label}</span>
                </>
              ) : null}
            </nav>
          </div>
          <div className="text-xs text-slate-500 hidden sm:block">
            WhatsApp-First Catalogue &amp; Campaign Platform
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
