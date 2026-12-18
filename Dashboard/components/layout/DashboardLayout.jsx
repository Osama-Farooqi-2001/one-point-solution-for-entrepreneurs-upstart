import React, { useEffect, useState } from "react";
import AppIcon from "../../../src/components/ui/AppIcon";
import SidebarNav from "./SidebarNav";
import SidebarUserPanel from "./SidebarUserPanel";
import AdminTopBar from "./AdminTopBar";
import YutaChatDrawer from "../yuta/YutaChatDrawer";
import { ThemeProvider, usePlatformTheme } from "../theme/ThemeProvider";
import { isAdminRole, normalizeRole, ROLES } from "../../constants/roles";
import { PERMISSIONS } from "../../constants/permissions";

const NAV_COLLAPSED_KEY = "upstart.dashboardNavCollapsed";

function workspaceLabel(role, isSuperAdmin) {
  if (isAdminRole(role, isSuperAdmin)) return "Admin workspace";
  switch (normalizeRole(role)) {
    case ROLES.ENTREPRENEUR:
      return "Founder workspace";
    case ROLES.MENTOR:
      return "Mentor workspace";
    case ROLES.VENDOR:
      return "Vendor workspace";
    case ROLES.MARKETING:
      return "Marketing workspace";
    case ROLES.COURIER:
      return "Courier workspace";
    default:
      return "Workspace";
  }
}

function NavColumn({
  auth,
  navSections,
  openSection,
  onToggleSection,
  onNavigate,
  unreadNotifications,
  favoritesCount,
  onRequestClose,
  collapsed = false,
  onToggleCollapse,
  className = "",
}) {
  const { isDark } = usePlatformTheme();
  const tone = isDark ? "dark" : "light";
  const navigateAndClose = (path) => {
    onNavigate(path);
    onRequestClose?.();
  };

  const label = workspaceLabel(auth.role, auth.isSuperAdmin);

  return (
    <aside
      className={`flex h-full min-h-0 flex-col border-r transition-[width] duration-200 ease-out ${
        isDark ? "border-slate-700 bg-slate-950" : "border-slate-200 bg-slate-50/95"
      } ${className}`}
    >
      <div
        className={`flex shrink-0 border-b ${
          isDark ? "border-slate-700" : "border-slate-200"
        } ${
          collapsed
            ? "flex-col items-center gap-2 px-2 py-3"
            : "items-start justify-between gap-2 px-3 py-4 sm:px-4 sm:py-5"
        }`}
      >
        <div className={collapsed ? "flex flex-col items-center gap-2" : "min-w-0"}>
          <button
            type="button"
            onClick={() => {
              if (collapsed) onToggleCollapse?.();
              else onNavigate("/dashboard");
            }}
            className={`rounded-xl p-1 transition ${
              isDark ? "hover:bg-slate-800" : "hover:bg-white"
            }`}
            title={collapsed ? "Expand navigation" : "Go to dashboard"}
            aria-label={collapsed ? "Expand navigation" : "Go to dashboard"}
          >
            <img
              src="/images/upstart-logo.png"
              alt="Upstart"
              className={`object-contain ${collapsed ? "h-9 w-9" : "h-9 w-auto sm:h-10"}`}
            />
          </button>
          {!collapsed && (
            <p
              className={`mt-2 text-[11px] font-semibold uppercase tracking-[0.18em] ${
                isDark ? "text-slate-500" : "text-slate-400"
              }`}
            >
              {label}
            </p>
          )}
        </div>

        <div className={`flex shrink-0 items-center gap-1 ${collapsed ? "flex-col" : ""}`}>
          {onToggleCollapse && !onRequestClose && (
            <button
              type="button"
              onClick={onToggleCollapse}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition ${
                isDark
                  ? "border-slate-600 bg-slate-800 text-slate-300 hover:border-blue-400 hover:text-blue-300"
                  : "border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-700"
              }`}
              aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
              title={collapsed ? "Expand navigation" : "Collapse navigation"}
            >
              <AppIcon name={collapsed ? "chevron-right" : "chevron-left"} size="sm" />
            </button>
          )}

          {onRequestClose && (
            <button
              type="button"
              onClick={onRequestClose}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border lg:hidden ${
                isDark
                  ? "border-slate-600 bg-slate-800 text-slate-300"
                  : "border-slate-200 bg-white text-slate-600"
              }`}
              aria-label="Close navigation"
            >
              <AppIcon name="x" size="sm" />
            </button>
          )}
        </div>
      </div>

      <SidebarNav
        navSections={navSections}
        openSection={openSection}
        onToggleSection={onToggleSection}
        onNavigate={navigateAndClose}
        unreadNotifications={unreadNotifications}
        favoritesCount={favoritesCount}
        tone={tone}
        collapsed={collapsed}
      />

      <SidebarUserPanel
        username={auth.username}
        role={auth.role}
        isSuperAdmin={auth.isSuperAdmin}
        roleLoading={auth.roleLoading}
        profileImageUrl={auth.profileImageUrl}
        onLogout={auth.handleLogout}
        tone={tone}
        collapsed={collapsed}
      />
    </aside>
  );
}

/**
 * Shared workspace shell for every role — same layout/theme as Admin,
 * with role-filtered navigation sections.
 */
export default function DashboardLayout({
  auth,
  navSections,
  openSection,
  onToggleSection,
  onNavigate,
  unreadNotifications,
  unreadMessages = 0,
  favoritesCount = 0,
  children,
}) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [yutaOpen, setYutaOpen] = useState(false);
  const showYuta = auth.hasPermission?.(PERMISSIONS.YUTA_CHAT) !== false;
  const [navCollapsed, setNavCollapsed] = useState(() => {
    try {
      return localStorage.getItem(NAV_COLLAPSED_KEY) === "1";
    } catch {
      return false;
    }
  });

  const setCollapsed = (next) => {
    setNavCollapsed(next);
    try {
      localStorage.setItem(NAV_COLLAPSED_KEY, next ? "1" : "0");
    } catch {
      /* ignore */
    }
  };

  const toggleCollapse = () => setCollapsed(!navCollapsed);

  const handleToggleSection = (label) => {
    if (navCollapsed) setCollapsed(false);
    onToggleSection(label);
  };

  useEffect(() => {
    if (!mobileNavOpen) return undefined;

    const onKeyDown = (event) => {
      if (event.key === "Escape") setMobileNavOpen(false);
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileNavOpen]);

  useEffect(() => {
    let media;
    try {
      if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
        return undefined;
      }
      media = window.matchMedia("(min-width: 1024px)");
    } catch {
      return undefined;
    }

    const closeOnDesktop = (event) => {
      try {
        if (event?.matches) setMobileNavOpen(false);
      } catch {
        /* ignore */
      }
    };

    try {
      if (typeof media.addEventListener === "function") {
        media.addEventListener("change", closeOnDesktop);
        return () => {
          try {
            media.removeEventListener("change", closeOnDesktop);
          } catch {
            /* ignore */
          }
        };
      }
      if (typeof media.addListener === "function") {
        media.addListener(closeOnDesktop);
        return () => {
          try {
            media.removeListener(closeOnDesktop);
          } catch {
            /* ignore */
          }
        };
      }
    } catch {
      /* ignore */
    }
    return undefined;
  }, []);

  return (
    <ThemeProvider>
      <DashboardShell
        auth={auth}
        navSections={navSections}
        openSection={openSection}
        onToggleSection={onToggleSection}
        handleToggleSection={handleToggleSection}
        onNavigate={onNavigate}
        unreadNotifications={unreadNotifications}
        unreadMessages={unreadMessages}
        favoritesCount={favoritesCount}
        mobileNavOpen={mobileNavOpen}
        setMobileNavOpen={setMobileNavOpen}
        navCollapsed={navCollapsed}
        toggleCollapse={toggleCollapse}
        showYuta={showYuta}
        yutaOpen={yutaOpen}
        setYutaOpen={setYutaOpen}
      >
        {children}
      </DashboardShell>
    </ThemeProvider>
  );
}

function DashboardShell({
  auth,
  navSections,
  openSection,
  onToggleSection,
  handleToggleSection,
  onNavigate,
  unreadNotifications,
  unreadMessages,
  favoritesCount,
  mobileNavOpen,
  setMobileNavOpen,
  navCollapsed,
  toggleCollapse,
  showYuta,
  yutaOpen,
  setYutaOpen,
  children,
}) {
  const { isDark } = usePlatformTheme();

  return (
    <div
      className={
        "platform-shell flex h-svh min-h-0 w-full overflow-hidden " +
        (isDark
          ? "bg-[radial-gradient(900px_480px_at_10%_-10%,#1e3a5f_0%,transparent_55%),radial-gradient(700px_420px_at_90%_0%,#0f172a_0%,transparent_50%),linear-gradient(180deg,#0b1220_0%,#020617_100%)]"
          : "bg-[radial-gradient(900px_480px_at_10%_-10%,#dbeafe_0%,transparent_55%),radial-gradient(700px_420px_at_90%_0%,#e2e8f0_0%,transparent_50%),linear-gradient(180deg,#f8fafc_0%,#eef2f7_100%)]")
      }
      data-theme={isDark ? "dark" : "light"}
    >
      <div
        className={
          "relative flex h-full min-h-0 w-full overflow-hidden shadow-sm " +
          (isDark ? "bg-slate-900/95" : "bg-white/95")
        }
      >
        <NavColumn
          auth={auth}
          navSections={navSections}
          openSection={openSection}
          onToggleSection={handleToggleSection}
          onNavigate={onNavigate}
          unreadNotifications={unreadNotifications}
          favoritesCount={favoritesCount}
          collapsed={navCollapsed}
          onToggleCollapse={toggleCollapse}
          className={`hidden shrink-0 lg:flex ${navCollapsed ? "w-[4.75rem]" : "w-[15.5rem]"}`}
        />

        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <button
              type="button"
              className="absolute inset-0 bg-slate-950/45 backdrop-blur-[1px]"
              aria-label="Close navigation overlay"
              onClick={() => setMobileNavOpen(false)}
            />
            <div className="absolute inset-y-0 left-0 flex w-[min(19rem,88vw)] max-w-full shadow-2xl">
              <NavColumn
                auth={auth}
                navSections={navSections}
                openSection={openSection}
                onToggleSection={onToggleSection}
                onNavigate={onNavigate}
                unreadNotifications={unreadNotifications}
                favoritesCount={favoritesCount}
                onRequestClose={() => setMobileNavOpen(false)}
                className="w-full"
              />
            </div>
          </div>
        )}

        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <div className="min-h-0 flex-1 overflow-y-auto">
            <AdminTopBar
              unreadNotifications={unreadNotifications}
              unreadMessages={unreadMessages}
              onNavigate={onNavigate}
              onOpenNav={() => setMobileNavOpen(true)}
              showMessages={auth.hasPermission?.(PERMISSIONS.MESSAGES_VIEW) !== false}
              showYuta={showYuta}
              onOpenYuta={() => setYutaOpen(true)}
            />
            <main className="platform-main min-w-0 px-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4 sm:px-5 sm:pb-8 sm:pt-5 md:px-6 lg:px-7 xl:px-8">
              {children}
            </main>
          </div>
          {showYuta ? (
            <YutaChatDrawer
              role={auth.role}
              isSuperAdmin={auth.isSuperAdmin}
              open={yutaOpen}
              onOpenChange={setYutaOpen}
              hideFab
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}

