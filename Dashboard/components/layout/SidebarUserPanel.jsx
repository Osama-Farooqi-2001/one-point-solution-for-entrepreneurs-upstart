import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import AppIcon from "../../../src/components/ui/AppIcon";
import UserAvatar from "../../../src/components/ui/UserAvatar";
import { formatDashboardRoleLabel } from "../../../src/utils/dashboardUtils";
import { VIEW_KEYS } from "../../constants/views";

function menuHost() {
  if (typeof document === "undefined") return null;
  return document.querySelector(".platform-shell") || document.body;
}

export default function SidebarUserPanel({
  username,
  email = "",
  role,
  isSuperAdmin,
  roleLoading,
  profileImageUrl = "",
  userId = "",
  onLogout,
  onNavigate,
  unreadNotifications = 0,
  collapsed = false,
}) {
  const roleLabel = isSuperAdmin
    ? "Super Admin"
    : roleLoading
      ? "…"
      : formatDashboardRoleLabel(role) || "User";
  const subtitle = email || roleLabel;
  const isAdminAvatar =
    Boolean(isSuperAdmin) || String(role || "").toLowerCase() === "admin";
  // Admin / Super Admin with no uploaded photo → Upstart logo (not shield).
  const usePlatformLogo = isAdminAvatar && !String(profileImageUrl || "").trim();

  const avatarUser = {
    username,
    role: isAdminAvatar ? "admin" : role,
    profileImageUrl,
    avatarUrl: profileImageUrl,
  };

  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState(null);

  const placeMenu = () => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const width = collapsed ? 232 : Math.max(rect.width, 220);
    if (collapsed) {
      setCoords({
        left: Math.min(rect.right + 8, window.innerWidth - width - 8),
        bottom: Math.max(8, window.innerHeight - rect.bottom),
        width,
      });
      return;
    }
    setCoords({
      left: rect.left,
      bottom: window.innerHeight - rect.top + 8,
      width: Math.min(width, window.innerWidth - 16),
    });
  };

  useLayoutEffect(() => {
    if (!open) return undefined;
    placeMenu();
    const onWin = () => placeMenu();
    window.addEventListener("resize", onWin);
    window.addEventListener("scroll", onWin, true);
    return () => {
      window.removeEventListener("resize", onWin);
      window.removeEventListener("scroll", onWin, true);
    };
  }, [open, collapsed]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onPointer = (event) => {
      const target = event.target;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onPointer);
    };
  }, [open]);

  const go = (path) => {
    setOpen(false);
    onNavigate?.(path);
  };

  const goToProfile = (view, params) => {
    setOpen(false);
    onNavigate?.(view, params);
  };

  const host = open ? menuHost() : null;

  return (
    <div
      className={`dash-user-footer mt-auto border-t border-slate-200 ${
        collapsed ? "px-2 py-3" : "px-3 py-3"
      }`}
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        title={`${username} · ${roleLabel}`}
        className={`dash-user-chip relative ${collapsed ? "dash-user-chip--collapsed" : ""}`}
      >
        <span className="relative shrink-0">
          <UserAvatar
            user={avatarUser}
            name={username}
            role={avatarUser.role}
            imageUrl={profileImageUrl}
            size="sm"
            shape="rounded"
            showVerifiedBadge={false}
            usePlatformLogo={usePlatformLogo}
            className="[&>div]:!h-9 [&>div]:!w-9 [&>div]:!rounded-xl"
          />
          {unreadNotifications > 0 ? (
            <span className="dash-user-unread-badge">
              {unreadNotifications > 9 ? "9+" : unreadNotifications}
            </span>
          ) : null}
        </span>
        {!collapsed && (
          <>
            <span className="min-w-0 flex-1 text-left">
              <span className="block truncate text-sm font-semibold text-slate-900">
                {username}
              </span>
              <span className="block truncate text-xs text-slate-500">{subtitle}</span>
            </span>
            <AppIcon
              name="chevrons-up-down"
              size="xs"
              className="shrink-0 text-slate-400"
            />
          </>
        )}
      </button>

      {open && host && coords
        ? createPortal(
            <div
              ref={menuRef}
              role="menu"
              className="dash-user-menu"
              style={{
                left: coords.left,
                bottom: coords.bottom,
                width: coords.width,
              }}
            >
              <div className="flex items-center gap-3 px-3 py-3">
                <UserAvatar
                  user={avatarUser}
                  name={username}
                  role={avatarUser.role}
                  imageUrl={profileImageUrl}
                  size="sm"
                  shape="rounded"
                  showVerifiedBadge={false}
                  usePlatformLogo={usePlatformLogo}
                  className="[&>div]:!h-9 [&>div]:!w-9 [&>div]:!rounded-xl"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">{username}</p>
                  <p className="truncate text-xs text-slate-500">{subtitle}</p>
                </div>
              </div>

              <div className="dash-user-menu__rule" />

              <button
                type="button"
                role="menuitem"
                onClick={() => go("/profile")}
                className="dash-user-menu__item"
              >
                <AppIcon name="user" size="sm" className="text-slate-500" />
                My Profile
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => goToProfile(VIEW_KEYS.PUBLIC_PROFILE, { userId })}
                className="dash-user-menu__item"
              >
                <AppIcon name="image" size="sm" className="text-slate-500" />
                Change Banner
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => go("/notifications")}
                className="dash-user-menu__item"
              >
                <AppIcon name="bell" size="sm" className="text-slate-500" />
                <span className="flex-1 text-left">Notifications</span>
                {unreadNotifications > 0 ? (
                  <span className="dash-user-unread-count">
                    {unreadNotifications > 9 ? "9+" : unreadNotifications}
                  </span>
                ) : null}
              </button>

              <div className="dash-user-menu__rule" />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onLogout?.();
                }}
                className="dash-user-menu__item"
              >
                <AppIcon name="log-out" size="sm" className="text-slate-500" />
                Logout
              </button>
            </div>,
            host
          )
        : null}
    </div>
  );
}
