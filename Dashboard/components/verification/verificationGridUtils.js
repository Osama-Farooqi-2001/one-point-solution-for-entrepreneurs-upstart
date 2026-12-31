export const HEAD_CELL =
  "px-4 py-3.5 text-[11px] font-semibold uppercase tracking-[0.08em] sm:px-5";
export const CELL = "px-4 py-3.5 align-middle sm:px-5";

export const ACTION_BUTTON =
  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-700 disabled:opacity-60";

export function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export function matchesSearch(row, query) {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return [row.userName, row.username, row.displayName, row.email, row.Email, row.role].some(
    (value) => String(value || "").toLowerCase().includes(needle)
  );
}
