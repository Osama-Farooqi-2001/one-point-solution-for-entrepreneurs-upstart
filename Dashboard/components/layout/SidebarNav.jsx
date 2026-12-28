import React, { useEffect, useState } from "react";
import AppIcon from "../../../src/components/ui/AppIcon";

/**
 * Light-theme navigation used by the admin floating workspace.
 * Supports a collapsed (icon-only) mode for the collapsible sidebar.
 */
export default function SidebarNav({
  navSections,
  openSection,
  onToggleSection,
  onNavigate,
  unreadNotifications = 0,
  favoritesCount = 0,
  tone = "dark",
  collapsed = false,
  activePath = "",
}) {
  const isLight = tone === "light";
  const [openGroup, setOpenGroup] = useState("");

  useEffect(() => {
    if (!activePath) return;
    for (const section of navSections) {
      for (const child of section.children || []) {
        if (child.children?.some((item) => item.path === activePath)) {
          setOpenGroup(child.label);
          return;
        }
      }
    }
  }, [activePath, navSections]);

  useEffect(() => {
    if (openSection !== "Reports" || openGroup) return;
    const reports = navSections.find((section) => section.label === "Reports");
    const groups = (reports?.children || []).filter((child) => child.children);
    if (groups.length === 1) setOpenGroup(groups[0].label);
  }, [openSection, openGroup, navSections]);

  // Replaces the browser's heavy black outline; still visible for keyboard users.
  const focusRing =
    "outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500/60";

  const itemBase = `${focusRing} ${isLight
    ? collapsed
      ? "flex h-11 w-11 items-center justify-center rounded-xl text-slate-600 transition hover:bg-white hover:text-slate-900 hover:shadow-sm"
      : "w-full text-left rounded-xl px-3 py-2.5 flex items-center gap-3 text-sm transition text-slate-700 hover:bg-white hover:text-slate-900 hover:shadow-sm"
    : collapsed
      ? "flex h-11 w-11 items-center justify-center rounded-xl text-slate-300 transition hover:bg-slate-800"
      : "w-full text-left rounded-2xl px-4 py-3 flex items-center gap-3 text-sm hover:bg-slate-800 transition text-slate-200"}`;

  const iconClass = isLight ? "text-slate-500" : "text-slate-300";
  const childBase = `${focusRing} ${isLight
    ? "w-full text-left rounded-lg px-3 py-2 text-sm text-slate-500 hover:bg-white hover:text-blue-700 transition"
    : "w-full text-left rounded-xl px-3 py-2 text-sm text-slate-400 hover:text-white hover:bg-slate-800 transition"}`;
  const compactChildBase = `${focusRing} ${isLight
    ? "w-full text-left rounded-md px-2 py-1.5 text-[12px] leading-4 text-slate-500 hover:bg-white hover:text-blue-700 transition"
    : "w-full text-left rounded-lg px-2 py-1.5 text-[12px] leading-4 text-slate-400 hover:text-white hover:bg-slate-800 transition"}`;

  return (
    <nav
      className={`flex-1 overflow-y-auto ${
        collapsed
          ? "flex flex-col items-center gap-1 px-2 py-3"
          : isLight
            ? "space-y-1 px-3 py-4"
            : "space-y-1 px-4 py-6"
      }`}
    >
      {navSections.map((section) => {
        const isOpen = openSection === section.label;
        const badge =
          section.label === "Notifications" && unreadNotifications > 0
            ? unreadNotifications
            : section.label === "Favorites" && favoritesCount > 0
              ? favoritesCount
              : 0;

        if (collapsed) {
          return (
            <button
              key={section.label}
              type="button"
              title={section.label}
              onClick={() => {
                if (section.children === null) onNavigate(section.path);
                else onToggleSection(section.label);
              }}
              className={`${itemBase} relative ${
                isOpen && isLight
                  ? "bg-white text-blue-700 shadow-sm ring-1 ring-slate-200/80"
                  : isOpen
                    ? "bg-slate-800 text-white"
                    : ""
              }`}
            >
              <AppIcon name={section.icon} size="sm" className={isOpen && isLight ? "text-blue-700" : iconClass} />
              {badge > 0 && (
                <span
                  className={`absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold text-white ${
                    section.label === "Notifications" ? "bg-red-600" : "bg-blue-700"
                  }`}
                >
                  {badge > 9 ? "9+" : badge}
                </span>
              )}
            </button>
          );
        }

        return (
          <div key={section.label}>
            {section.children === null ? (
              <button
                type="button"
                onClick={() => onNavigate(section.path)}
                className={itemBase}
              >
                <AppIcon name={section.icon} size="sm" className={iconClass} />
                <span className="flex-1 font-medium">{section.label}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onToggleSection(section.label)}
                className={`${itemBase} ${
                  isOpen && isLight
                    ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/80"
                    : ""
                }`}
              >
                <AppIcon name={section.icon} size="sm" className={iconClass} />
                <span className="relative flex-1 font-medium">
                  {section.label}
                  {badge > 0 && (
                    <span
                      className={`ml-2 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white ${
                        section.label === "Notifications"
                          ? "bg-red-600"
                          : section.label === "Favorites"
                            ? "bg-amber-500"
                            : "bg-blue-700"
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </span>
                <AppIcon
                  name="chevron-down"
                  size="xs"
                  className={`text-slate-400 transition-transform duration-300 ${
                    isOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
            )}

            {section.children && isOpen && (
              <div
                className={`mt-1 mb-2 space-y-0.5 ${
                  section.compact ? "max-h-80 overflow-y-auto" : ""
                } ${
                  isLight ? "ml-3 border-l border-slate-200 pl-3" : "ml-4 border-l border-slate-700 pl-3"
                }`}
              >
                {section.children.map((child) => {
                  if (child.children) {
                    const groupOpen = openGroup === child.label;
                    return (
                      <div key={child.label}>
                        <button
                          type="button"
                          onClick={() => setOpenGroup((prev) => (prev === child.label ? "" : child.label))}
                          className={`${compactChildBase} flex items-center justify-between gap-2 font-semibold ${
                            groupOpen
                              ? isLight
                                ? "text-slate-800"
                                : "text-white"
                              : ""
                          }`}
                        >
                          <span>{child.label}</span>
                          <AppIcon
                            name="chevron-down"
                            size="xs"
                            className={`shrink-0 text-slate-400 transition-transform duration-300 ${
                              groupOpen ? "rotate-180" : ""
                            }`}
                          />
                        </button>
                        {groupOpen ? (
                          <div
                            className={`mt-0.5 space-y-0.5 ${
                              isLight ? "ml-2 border-l border-slate-200 pl-2" : "ml-2 border-l border-slate-700 pl-2"
                            }`}
                          >
                            {child.children.map((item) => {
                              const selected = activePath === item.path;
                              return (
                                <button
                                  key={item.path || item.label}
                                  type="button"
                                  onClick={() => onNavigate(item.path)}
                                  className={`${compactChildBase} ${
                                    selected
                                      ? isLight
                                        ? "bg-white font-semibold text-blue-700 shadow-sm"
                                        : "bg-slate-800 font-semibold text-white"
                                      : ""
                                  }`}
                                >
                                  {item.label}
                                </button>
                              );
                            })}
                          </div>
                        ) : null}
                      </div>
                    );
                  }

                  const selected = activePath === child.path;
                  return (
                    <button
                      key={child.path || child.label}
                      type="button"
                      onClick={() => onNavigate(child.path)}
                      className={`${section.compact ? compactChildBase : childBase} ${
                        selected
                          ? isLight
                            ? "bg-white font-semibold text-blue-700 shadow-sm"
                            : "bg-slate-800 font-semibold text-white"
                          : ""
                      }`}
                    >
                      {child.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}
