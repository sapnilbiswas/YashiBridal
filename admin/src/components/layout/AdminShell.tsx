"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  BarChart3,
  Package,
  FolderTree,
  Layers,
  Image as ImageIcon,
  SlidersHorizontal,
  SwatchBook,
  Users,
  Filter,
  Megaphone,
  FileText,
  MessageSquare,
  LayoutTemplate,
  Palette,
  Globe,
  Search,
  Settings,
  UserCog,
  ScrollText,
  Gauge,
  LogOut,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  Bell,
  Sun,
  Moon,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
} from "lucide-react";
import { signOut } from "@repo/auth/client";
import type { AdminRole } from "@repo/types";
import { useAdminTheme } from "../providers/ThemeProvider";
import { CommandPalette, type CommandNavEntry } from "./CommandPalette";

interface NavItemConfig {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  matchPaths?: string[];
  allowedRoles?: AdminRole[];
}

interface NavGroupConfig {
  id: string;
  label: string;
  allowedRoles?: AdminRole[];
  items: NavItemConfig[];
}

function canRoleAccess(role: AdminRole, allowedRoles?: readonly AdminRole[]): boolean {
  if (role === "SUPER_ADMIN") return true;
  if (!allowedRoles || allowedRoles.length === 0) return true;
  return allowedRoles.includes(role);
}

const NAV_GROUPS: NavGroupConfig[] = [
  {
    id: "overview",
    label: "Overview",
    items: [
      { href: "/", label: "Dashboard", icon: LayoutDashboard },
      { href: "/analytics", label: "Analytics", icon: BarChart3, allowedRoles: ["ADMIN", "ANALYST"] },
    ],
  },
  {
    id: "catalogue",
    label: "Catalogue",
    allowedRoles: ["ADMIN", "CATALOG_MANAGER", "ANALYST"],
    items: [
      { href: "/products", label: "Products", icon: Package, allowedRoles: ["ADMIN", "CATALOG_MANAGER"] },
      { href: "/categories", label: "Categories", icon: FolderTree, allowedRoles: ["ADMIN", "CATALOG_MANAGER"] },
      { href: "/collections", label: "Collections", icon: Layers, allowedRoles: ["ADMIN", "CATALOG_MANAGER"] },
      { href: "/media", label: "Media library", icon: ImageIcon, allowedRoles: ["ADMIN", "CATALOG_MANAGER"] },
      { href: "/attributes", label: "Product attributes", icon: SlidersHorizontal, allowedRoles: ["ADMIN", "CATALOG_MANAGER", "ANALYST"] },
      { href: "/colors", label: "Colours & shades", icon: SwatchBook, allowedRoles: ["ADMIN", "CATALOG_MANAGER"] },
    ],
  },
  {
    id: "marketing",
    label: "Marketing",
    allowedRoles: ["ADMIN", "CAMPAIGN_MANAGER", "ANALYST"],
    items: [
      { href: "/contacts", label: "Contacts", icon: Users, allowedRoles: ["ADMIN", "CAMPAIGN_MANAGER", "ANALYST"] },
      { href: "/segments", label: "Contact segments", icon: Filter, allowedRoles: ["ADMIN", "CAMPAIGN_MANAGER", "ANALYST"] },
      { href: "/campaigns", label: "WhatsApp campaigns", icon: Megaphone, allowedRoles: ["ADMIN", "CAMPAIGN_MANAGER", "ANALYST"] },
      { href: "/templates", label: "Message templates", icon: FileText, allowedRoles: ["ADMIN", "CAMPAIGN_MANAGER", "ANALYST"] },
      { href: "/messages", label: "Conversations", icon: MessageSquare, allowedRoles: ["ADMIN", "CAMPAIGN_MANAGER", "ANALYST"] },
    ],
  },
  {
    id: "storefront",
    label: "Storefront",
    allowedRoles: ["CATALOG_MANAGER", "ANALYST"],
    items: [
      { href: "/appearance?section=homepage", label: "Homepage management", icon: LayoutTemplate, allowedRoles: ["CATALOG_MANAGER"] },
      { href: "/appearance", label: "Appearance", icon: Palette, allowedRoles: ["CATALOG_MANAGER"] },
      { href: "/seo", label: "SEO management", icon: Globe, allowedRoles: ["CATALOG_MANAGER", "ANALYST"] },
      { href: "/search", label: "Search management", icon: Search, allowedRoles: ["CATALOG_MANAGER", "ANALYST"] },
    ],
  },
  {
    id: "administration",
    label: "Administration",
    allowedRoles: ["SUPER_ADMIN", "ANALYST"],
    items: [
      { href: "/settings", label: "Settings", icon: Settings, allowedRoles: ["SUPER_ADMIN"] },
      { href: "/infrastructure", label: "Infrastructure & cost", icon: Gauge, allowedRoles: ["SUPER_ADMIN"] },
      { href: "/users", label: "User management", icon: UserCog, allowedRoles: ["SUPER_ADMIN"] },
      { href: "/audit-logs", label: "Audit logs", icon: ScrollText, allowedRoles: ["SUPER_ADMIN", "ANALYST"] },
    ],
  },
];

interface LiveAlerts {
  failedCampaigns: Array<{ id: string; name: string }>;
  failedSyncJobs: number;
  unreadConversations: number;
}

export function AdminShell({
  user,
  children,
}: {
  user: { name: string; email: string; role: AdminRole };
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useAdminTheme();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [alerts, setAlerts] = useState<LiveAlerts>({
    failedCampaigns: [],
    failedSyncJobs: 0,
    unreadConversations: 0,
  });

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/command?mode=alerts")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: LiveAlerts | null) => {
        if (active && data) setAlerts(data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, []);

  const visibleNavGroups = useMemo(
    () =>
      NAV_GROUPS.filter((g) => canRoleAccess(user.role, g.allowedRoles))
        .map((g) => ({
          ...g,
          items: g.items.filter((i) => canRoleAccess(user.role, i.allowedRoles)),
        }))
        .filter((g) => g.items.length > 0),
    [user.role]
  );

  const flatNavEntries: CommandNavEntry[] = useMemo(
    () =>
      visibleNavGroups.flatMap((g) =>
        g.items.map((i) => ({ href: i.href, label: i.label, group: g.label }))
      ),
    [visibleNavGroups]
  );

  const isItemActive = (item: NavItemConfig) => {
    const baseHref = item.href.split("?")[0] ?? item.href;
    if (baseHref === "/") return pathname === "/";
    if (item.href.includes("?")) return false;
    return pathname === baseHref || pathname.startsWith(`${baseHref}/`);
  };

  const activeContext = useMemo(() => {
    for (const grp of NAV_GROUPS) {
      for (const item of grp.items) {
        if (isItemActive(item)) {
          return { group: grp.label, item: item.label };
        }
      }
    }
    return { group: "Admin", item: "Console" };
  }, [pathname]);

  const totalAlerts =
    alerts.failedCampaigns.length +
    (alerts.failedSyncJobs > 0 ? 1 : 0) +
    (alerts.unreadConversations > 0 ? 1 : 0);

  const handleLogout = async () => {
    await signOut();
    router.push("/login");
    router.refresh();
  };

  const toggleGroup = (id: string) =>
    setCollapsedGroups((prev) => ({ ...prev, [id]: !prev[id] }));

  const SidebarContent = (isMobileDrawer: boolean) => (
    <div className="flex flex-col h-full bg-[#161412] dark:bg-[#0E1015] text-slate-200 border-r border-white/10">
      <div className="h-14 px-3.5 flex items-center justify-between border-b border-white/10 shrink-0">
        {!collapsed || isMobileDrawer ? (
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className="flex flex-col leading-none min-w-0"
          >
            <span className="font-semibold tracking-wide text-white text-sm truncate">
              Yashi Bridal <span className="text-[#E5C89B] font-normal">Admin</span>
            </span>
            <span className="text-[9px] uppercase tracking-[0.16em] text-slate-400 mt-0.5 truncate">
              by New Prem Nagar
            </span>
          </Link>
        ) : (
          <Link
            href="/"
            title="Yashi Bridal Admin"
            className="mx-auto text-[#E5C89B] font-bold text-xs tracking-wider"
          >
            YB
          </Link>
        )}

        {isMobileDrawer ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation drawer"
            className="p-1.5 text-slate-400 hover:text-white rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden md:inline-flex p-1.5 text-slate-400 hover:text-white rounded-md"
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        )}
      </div>

      <nav
        aria-label="Admin navigation"
        className="flex-1 overflow-y-auto py-3 px-2 space-y-4"
      >
        {visibleNavGroups.map((group) => {
          const isGrpCollapsed = !collapsed && collapsedGroups[group.id];
          return (
            <div key={group.id} className="space-y-0.5">
              {!collapsed || isMobileDrawer ? (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  className="w-full flex items-center justify-between px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] font-semibold text-slate-400 hover:text-slate-200 transition-colors"
                >
                  <span>{group.label}</span>
                  <ChevronRight
                    className={`w-3 h-3 transition-transform duration-150 ${
                      isGrpCollapsed ? "" : "rotate-90"
                    }`}
                  />
                </button>
              ) : (
                <div className="h-px bg-white/10 mx-2 my-2" />
              )}

              {!isGrpCollapsed ? (
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = isItemActive(item);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        title={collapsed && !isMobileDrawer ? item.label : undefined}
                        className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] transition-colors duration-150 ${
                          active
                            ? "bg-[#A67C52] text-white font-medium shadow-xs"
                            : "text-slate-300 hover:bg-white/10 hover:text-white"
                        } ${collapsed && !isMobileDrawer ? "justify-center" : ""}`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        {!collapsed || isMobileDrawer ? (
                          <span className="truncate">{item.label}</span>
                        ) : null}
                      </Link>
                    );
                  })}
                </div>
              ) : null}
            </div>
          );
        })}
      </nav>

      <div className="p-2.5 border-t border-white/10 shrink-0">
        {!collapsed || isMobileDrawer ? (
          <div className="px-2 py-1.5 mb-1.5 rounded-lg bg-white/5">
            <p className="text-xs font-medium text-white truncate">{user.name}</p>
            <p className="text-[11px] text-slate-400 truncate">
              {user.role} · {user.email}
            </p>
          </div>
        ) : null}
        <button
          type="button"
          onClick={handleLogout}
          title={collapsed && !isMobileDrawer ? "Sign Out" : undefined}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!collapsed || isMobileDrawer ? <span>Sign Out</span> : null}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F6F7F9] dark:bg-[#0B0D11] text-slate-900 dark:text-slate-100">
      {/* Desktop & Tablet Collapsible Sidebar */}
      <aside
        className={`hidden md:block shrink-0 transition-[width] duration-150 ${
          collapsed ? "w-16" : "w-60"
        }`}
      >
        <div className="sticky top-0 h-screen">{SidebarContent(false)}</div>
      </aside>

      {/* Mobile Slide-out Navigation Drawer */}
      {mobileOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
          className="fixed inset-0 z-50 md:hidden bg-black/55 backdrop-blur-[1px] flex"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <div className="w-64 max-w-[85vw] h-full">{SidebarContent(true)}</div>
        </div>
      ) : null}

      <div className="flex-1 flex flex-col min-w-0">
        {/* Sticky Top Command & Utility Bar */}
        <header className="sticky top-0 z-30 h-14 bg-white/95 dark:bg-[#13161D]/95 backdrop-blur-md border-b border-slate-200 dark:border-[#232936] px-3 sm:px-5 lg:px-7 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden p-1.5 -ml-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs min-w-0">
              <span className="text-slate-400 hidden sm:inline truncate">
                {activeContext.group}
              </span>
              <span className="text-slate-300 dark:text-slate-600 hidden sm:inline">/</span>
              <span className="font-medium text-slate-900 dark:text-slate-100 truncate">
                {activeContext.item}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Global Search / Command Palette Trigger */}
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open command palette"
              className="inline-flex items-center gap-2 h-8 px-2.5 sm:px-3 rounded-lg border border-slate-200 dark:border-[#232936] bg-slate-50 dark:bg-[#0F1218] text-xs text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
            >
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Search or jump...</span>
              <kbd className="hidden lg:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono bg-white dark:bg-[#1B2029] border border-slate-200 dark:border-slate-700 rounded">
                ⌘K
              </kbd>
            </button>

            {/* Light / Dark Mode Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-[#232936] bg-white dark:bg-[#0F1218] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notification Centre */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Open notifications"
                className="relative w-8 h-8 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-[#232936] bg-white dark:bg-[#0F1218] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <Bell className="w-4 h-4" />
                {totalAlerts > 0 ? (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center">
                    {totalAlerts}
                  </span>
                ) : null}
              </button>

              {notifOpen ? (
                <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-white dark:bg-[#13161D] border border-slate-200 dark:border-[#232936] rounded-xl shadow-xl z-40 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-slate-100 dark:border-[#232936] flex items-center justify-between">
                    <span className="text-xs font-semibold">Operational Alerts</span>
                    <span className="text-[11px] text-slate-400">{totalAlerts} active</span>
                  </div>
                  <div className="p-2 space-y-1 max-h-72 overflow-y-auto text-xs">
                    {totalAlerts === 0 ? (
                      <p className="p-4 text-center text-slate-500">
                        All systems nominal. No failed campaigns or sync jobs.
                      </p>
                    ) : (
                      <>
                        {alerts.failedCampaigns.map((c) => (
                          <Link
                            key={c.id}
                            href={`/campaigns/${c.id}`}
                            onClick={() => setNotifOpen(false)}
                            className="flex items-start gap-2.5 p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60"
                          >
                            <AlertTriangle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                            <div>
                              <p className="font-medium text-slate-900 dark:text-slate-100">
                                Failed campaign: {c.name}
                              </p>
                              <p className="text-[11px] text-slate-500">Inspect delivery errors</p>
                            </div>
                          </Link>
                        ))}
                        {alerts.failedSyncJobs > 0 && canRoleAccess(user.role, ["CATALOG_MANAGER"]) ? (
                          <Link
                            href="/search"
                            onClick={() => setNotifOpen(false)}
                            className="flex items-start gap-2.5 p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60"
                          >
                            <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                            <div>
                              <p className="font-medium">
                                {alerts.failedSyncJobs} search sync job(s) failed
                              </p>
                              <p className="text-[11px] text-slate-500">Retry from Search Console</p>
                            </div>
                          </Link>
                        ) : null}
                        {alerts.unreadConversations > 0 ? (
                          <Link
                            href="/messages"
                            onClick={() => setNotifOpen(false)}
                            className="flex items-start gap-2.5 p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60"
                          >
                            <MessageSquare className="w-4 h-4 text-[#A67C52] shrink-0 mt-0.5" />
                            <div>
                              <p className="font-medium">
                                {alerts.unreadConversations} unread customer conversation(s)
                              </p>
                              <p className="text-[11px] text-slate-500">Reply within 24h window</p>
                            </div>
                          </Link>
                        ) : null}
                      </>
                    )}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Administrator Profile Menu */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                aria-label="Administrator profile menu"
                className="inline-flex items-center gap-1.5 h-8 px-2 rounded-lg border border-slate-200 dark:border-[#232936] bg-white dark:bg-[#0F1218] text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <span className="w-5 h-5 rounded-full bg-[#2C1810] dark:bg-[#C8A074] text-white dark:text-[#0B0D11] text-[10px] font-bold flex items-center justify-center shrink-0">
                  {user.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden lg:inline max-w-[100px] truncate">{user.name}</span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>

              {profileOpen ? (
                <div className="absolute right-0 mt-2 w-60 bg-white dark:bg-[#13161D] border border-slate-200 dark:border-[#232936] rounded-xl shadow-xl z-40 overflow-hidden text-xs">
                  <div className="px-4 py-3 border-b border-slate-100 dark:border-[#232936]">
                    <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {user.name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {user.email}
                    </p>
                    <span className="inline-block mt-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#F5EFE6] dark:bg-[#C8A074]/15 text-[#78532F] dark:text-[#E5C89B]">
                      {user.role}
                    </span>
                  </div>
                  <div className="p-1.5 space-y-0.5">
                    {canRoleAccess(user.role, ["SUPER_ADMIN"]) ? (
                      <>
                        <Link
                          href="/settings"
                          onClick={() => setProfileOpen(false)}
                          className="block px-3 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60"
                        >
                          Platform Settings
                        </Link>
                        <Link
                          href="/users"
                          onClick={() => setProfileOpen(false)}
                          className="block px-3 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60"
                        >
                          Admin Users &amp; Roles
                        </Link>
                      </>
                    ) : null}
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full text-left px-3 py-2 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      Sign Out
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main className="flex-1 p-3 sm:p-5 lg:p-7 max-w-[1600px] w-full mx-auto min-w-0">
          {children}
        </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        navEntries={flatNavEntries}
        canManageCatalog={canRoleAccess(user.role, ["ADMIN", "CATALOG_MANAGER"])}
        canManageCampaigns={canRoleAccess(user.role, ["ADMIN", "CAMPAIGN_MANAGER"])}
        canManageStorefront={canRoleAccess(user.role, ["CATALOG_MANAGER"])}
      />
    </div>
  );
}
