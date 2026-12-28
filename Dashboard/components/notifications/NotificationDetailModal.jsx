import React, { useEffect, useMemo } from "react";
import AppIcon from "../../../src/components/ui/AppIcon";
import { parseNotificationDetailRows } from "../../utils/notificationFormat";

/**
 * Resolve in-app deep link for known notification types.
 * Connection notifications open My Connections when no explicit URL is provided.
 */
function resolveNotificationAction(notification) {
  const explicit = notification?.actionUrl ?? notification?.linkUrl ?? null;
  if (explicit) return { url: explicit, label: notification.actionLabel };

  const type = String(notification?.type ?? notification?.notificationType ?? "")
    .trim()
    .toLowerCase();
  const title = String(notification?.title ?? notification?.subject ?? "").toLowerCase();
  const body = String(
    notification?.message ?? notification?.body ?? notification?.content ?? ""
  ).toLowerCase();
  const haystack = `${type} ${title} ${body}`;

  if (
    /connection.?request|connect(ion)?\s+(received|accepted|declined)|new connection/i.test(
      haystack
    )
  ) {
    return { url: "/connections/requests", label: "Open Requests" };
  }

  if (/order|payment|invoice|refund/.test(haystack)) {
    return { url: "/orders", label: "Open Orders" };
  }

  if (/book|session|mentor|meeting/.test(haystack)) {
    return { url: "/mentor/sessions", label: "Open Sessions" };
  }

  return { url: null, label: null };
}

function typeLabel(notification) {
  const raw = notification?.type ?? notification?.notificationType ?? "";
  const cleaned = String(raw).trim();
  if (!cleaned) return "Update";
  return cleaned
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function notificationIcon(notification) {
  const haystack = [
    notification?.type,
    notification?.notificationType,
    notification?.title,
    notification?.subject,
    notification?.message,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (/order|payment|invoice|refund/.test(haystack)) return "package";
  if (/verif|profile|approve|reject/.test(haystack)) return "badge-check";
  if (/book|session|mentor|meeting/.test(haystack)) return "calendar";
  if (/connect|connection/.test(haystack)) return "users";
  if (/message|chat/.test(haystack)) return "message-square";
  return "bell";
}

function formatDetailTime(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("en-PK", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function NotificationDetailModal({ notification, onClose, onNavigate }) {
  useEffect(() => {
    if (!notification) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [notification, onClose]);

  const title = notification?.title ?? notification?.subject ?? "Message";
  const body =
    notification?.message ?? notification?.body ?? notification?.content ?? "";

  const detailRows = useMemo(
    () => parseNotificationDetailRows(body, title),
    [body, title]
  );

  if (!notification) return null;

  const resolved = resolveNotificationAction(notification);
  const actionUrl = resolved.url;
  const actionLabel =
    resolved.label ??
    notification.actionLabel ??
    (actionUrl?.startsWith("/") ? "Open" : "Visit link");
  const isInternal = actionUrl?.startsWith("/");
  const when = formatDetailTime(notification.createdAt);
  const icon = notificationIcon(notification);
  const unread = notification.isRead === false;

  const handleAction = () => {
    if (!actionUrl) return;
    if (isInternal && onNavigate) {
      onNavigate(actionUrl);
      onClose();
      return;
    }
    window.open(actionUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="notification-detail-title"
        className="max-h-[90svh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-slate-200/80 bg-white shadow-[0_24px_64px_-24px_rgba(15,23,42,0.45)] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-5 pb-4 pt-5 sm:px-6">
          <div className="flex min-w-0 items-start gap-3.5">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#e8f1fb] text-[#0a66c2] ring-1 ring-[#d6e6f7]">
              <AppIcon name={icon} size="md" />
            </span>
            <div className="min-w-0 pt-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#0a66c2]">
                  {typeLabel(notification)}
                </span>
                {unread ? (
                  <span className="rounded-full bg-[#0a66c2] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                    New
                  </span>
                ) : (
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    Read
                  </span>
                )}
              </div>
              <h2
                id="notification-detail-title"
                className="mt-1.5 text-lg font-semibold leading-snug tracking-tight text-slate-950"
              >
                {title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            title="Close"
            aria-label="Close"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <AppIcon name="x" size="sm" />
          </button>
        </div>

        <div className="mx-5 border-t border-slate-100 sm:mx-6" />

        <div className="space-y-4 px-5 py-5 sm:px-6">
          {detailRows.length > 0 ? (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <table className="w-full text-left text-sm">
                <tbody className="divide-y divide-slate-100">
                  {detailRows.map((row) => (
                    <tr key={`${row.label}-${row.value}`}>
                      <th
                        scope="row"
                        className="w-[38%] bg-slate-50/80 px-3.5 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500"
                      >
                        {row.label}
                      </th>
                      <td className="px-3.5 py-2.5 font-medium text-slate-800 break-words">
                        {row.value}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-[15px] leading-relaxed text-slate-600">
              No additional details.
            </p>
          )}

          {when ? (
            <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-500 ring-1 ring-slate-100">
              <AppIcon name="clock" size="sm" className="!h-3.5 !w-3.5 text-slate-400" />
              <span>{when}</span>
            </div>
          ) : null}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-3.5 py-2 text-sm font-semibold text-slate-600 transition hover:bg-white hover:text-slate-900"
          >
            Close
          </button>
          {actionUrl ? (
            <button
              type="button"
              onClick={handleAction}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0a66c2] px-3.5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#004182]"
            >
              {actionLabel}
              <AppIcon name="chevron-right" size="sm" className="!h-3.5 !w-3.5" />
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
