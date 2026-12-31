import React from "react";
import AppIcon from "../../../src/components/ui/AppIcon";
import { ACTION_BUTTON } from "./verificationGridUtils";

/** Shared look for the three admin verification grids. */

const ROLE_ICONS = {
  entrepreneur: "user",
  mentor: "graduation-cap",
  vendor: "store",
  courier: "truck",
  marketing: "megaphone",
  admin: "shield",
};

function initials(name) {
  const parts = String(name || "?").split(/[.\s_@-]+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return String(name || "?").slice(0, 2).toUpperCase();
}

export function GridToolbar({
  title,
  shown,
  total,
  search,
  onSearch,
  onRefresh,
  refreshing,
  placeholder = "Search name, email or role",
  children,
}) {
  return (
    <div className="data-grid-toolbar flex flex-col gap-3 border-b border-slate-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <div>
        <p className="text-sm font-semibold text-slate-900">{title}</p>
        <p className="text-xs text-slate-500">
          {shown === total ? `${total} total` : `${shown} of ${total}`}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {children}
        <div className="relative flex-1 sm:w-64 sm:flex-none">
          <AppIcon
            name="search"
            size="sm"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder={placeholder}
            aria-label="Search"
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <button type="button" onClick={onRefresh} disabled={refreshing} className={`${ACTION_BUTTON} py-2.5`}>
          <AppIcon name="refresh-cw" size="xs" />
          Refresh
        </button>
      </div>
    </div>
  );
}

export function UserCell({ name, email, onOpen }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#e8f1fb] text-xs font-bold tracking-wide text-[#0a66c2]">
        {initials(name)}
      </span>
      <div className="min-w-0">
        <button
          type="button"
          onClick={onOpen}
          className="block max-w-full truncate text-left text-sm font-semibold text-slate-900 underline-offset-2 hover:text-[#0a66c2] hover:underline"
        >
          {name}
        </button>
        <span className="block truncate text-xs text-slate-500">{email || "—"}</span>
      </div>
    </div>
  );
}

export function RoleChip({ role }) {
  const value = String(role || "").trim();
  if (!value) return <span className="text-sm text-slate-400">—</span>;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold capitalize text-slate-700">
      <AppIcon name={ROLE_ICONS[value.toLowerCase()] ?? "user"} size="xs" className="text-slate-400" />
      {value}
    </span>
  );
}

export function EmptyRow({ colSpan, icon, title, hint }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-6 py-14 text-center">
        <span className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#e8f1fb] text-[#0a66c2]">
          <AppIcon name={icon} size="lg" />
        </span>
        <p className="text-sm font-semibold text-slate-800">{title}</p>
        <p className="mt-1 text-sm text-slate-500">{hint}</p>
      </td>
    </tr>
  );
}
