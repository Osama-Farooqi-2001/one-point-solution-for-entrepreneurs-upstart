import React from "react";
import AppIcon from "../../../src/components/ui/AppIcon";
import { YUTA_AVATAR_SRC } from "../yuta/YutaChatDrawer";
import { usePlatformTheme } from "../theme/ThemeProvider";

/**
 * Sticky top bar: page chrome left · Theme · Yuta · Send (admin) + Messages + Notifications.
 */
export default function AdminTopBar({
  unreadNotifications = 0,
  unreadMessages = 0,
  onNavigate,
  onOpenNav,
  showMessages = true,
  showSendNotification = false,
  showYuta = false,
  onOpenYuta,
}) {
  const { isDark, toggleTheme } = usePlatformTheme();

  const chromeBtn =
    "inline-flex h-11 w-11 items-center justify-center rounded-2xl border shadow-sm transition " +
    (isDark
      ? "border-slate-600 bg-slate-800 text-slate-100 hover:border-blue-400 hover:bg-slate-700 hover:text-white"
      : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-800");

  return (
    <header
      className={
        "sticky top-0 z-30 flex shrink-0 items-center justify-between gap-3 border-b px-3 py-2.5 backdrop-blur-md sm:px-5 " +
        (isDark
          ? "border-slate-700/80 bg-slate-900/95"
          : "border-slate-200/80 bg-white/95")
      }
    >
      <div className="flex min-w-0 items-center gap-2">
        {onOpenNav ? (
          <button
            type="button"
            onClick={onOpenNav}
            className={
              "inline-flex h-10 w-10 items-center justify-center rounded-xl border shadow-sm transition lg:hidden " +
              (isDark
                ? "border-slate-600 bg-slate-800 text-slate-100 hover:border-blue-400 hover:text-blue-300"
                : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:text-blue-700")
            }
            aria-label="Open navigation"
          >
            <AppIcon name="menu" size="sm" />
          </button>
        ) : (
          <span className="hidden lg:block" />
        )}
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={toggleTheme}
          className={chromeBtn}
          aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
          title={isDark ? "Light mode" : "Dark mode"}
        >
          <AppIcon name={isDark ? "sun" : "moon"} size="sm" />
        </button>

        {showYuta ? (
          <button
            type="button"
            onClick={() => onOpenYuta?.()}
            className={
              "group inline-flex h-11 items-center gap-2 rounded-2xl border px-3 text-sm font-semibold shadow-sm transition sm:px-3.5 " +
              (isDark
                ? "border-slate-600 bg-slate-800 text-slate-100 hover:border-blue-400 hover:bg-slate-700 hover:text-white"
                : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-800")
            }
            aria-label="Open Yuta assistant"
            title="Yuta AI"
          >
            <img
              src={YUTA_AVATAR_SRC}
              alt=""
              className={
                "h-7 w-7 rounded-xl object-cover shadow-sm ring-1 " +
                (isDark ? "ring-slate-600" : "ring-slate-200/80")
              }
            />
            <span className="hidden sm:inline">Yuta</span>
          </button>
        ) : null}

        <div
          className={
            "inline-flex items-center gap-1 rounded-2xl border p-1 shadow-sm " +
            (isDark ? "border-slate-600 bg-slate-800" : "border-slate-200 bg-white")
          }
        >
          {showSendNotification ? (
            <button
              type="button"
              onClick={() => onNavigate?.("/notifications/send")}
              className={
                "inline-flex h-9 w-9 items-center justify-center rounded-xl transition sm:h-10 sm:w-10 " +
                (isDark
                  ? "text-slate-300 hover:bg-slate-700 hover:text-blue-300"
                  : "text-slate-600 hover:bg-slate-50 hover:text-blue-700")
              }
              aria-label="Send notification"
              title="Send notification"
            >
              <AppIcon name="megaphone" size="sm" />
            </button>
          ) : null}

          {showMessages ? (
            <button
              type="button"
              onClick={() => onNavigate?.("/messages")}
              className={
                "relative inline-flex h-9 w-9 items-center justify-center rounded-xl transition sm:h-10 sm:w-10 " +
                (isDark
                  ? "text-slate-300 hover:bg-slate-700 hover:text-blue-300"
                  : "text-slate-600 hover:bg-slate-50 hover:text-blue-700")
              }
              aria-label="Messages"
              title="Messages"
            >
              <AppIcon name="message-square" size="sm" />
              {unreadMessages > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-700 px-1 text-[10px] font-bold text-white">
                  {unreadMessages > 9 ? "9+" : unreadMessages}
                </span>
              )}
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => onNavigate?.("/notifications")}
            className={
              "relative inline-flex h-9 w-9 items-center justify-center rounded-xl transition sm:h-10 sm:w-10 " +
              (isDark
                ? "text-slate-300 hover:bg-slate-700 hover:text-blue-300"
                : "text-slate-600 hover:bg-slate-50 hover:text-blue-700")
            }
            aria-label="Notifications"
            title="Notifications"
          >
            <AppIcon name="bell" size="sm" />
            {unreadNotifications > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-700 px-1 text-[10px] font-bold text-white">
                {unreadNotifications > 9 ? "9+" : unreadNotifications}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
