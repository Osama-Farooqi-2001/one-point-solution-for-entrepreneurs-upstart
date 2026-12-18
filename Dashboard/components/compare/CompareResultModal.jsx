import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { LoadingInline } from "../../../Constants/LoadingScreen";

function formatMoney(amount, currency = "PKR") {
  const n = Number(amount);
  if (!Number.isFinite(n)) return "—";
  return `${currency} ${n.toLocaleString("en-PK", { maximumFractionDigits: 2 })}`;
}

function attributeDisplay(attr) {
  if (!attr) return "—";
  const status = String(attr.status || "").toLowerCase();
  if (status === "included") return "Included";
  if (status === "notincluded") return "Not included";
  if (status === "notavailable") return "N/A";
  if (status === "notspecified") return "—";
  return attr.displayValue || "—";
}

function attributeCellClass(attr) {
  const status = String(attr?.status || "").toLowerCase();
  if (attr?.isLowestPrice) return "bg-emerald-50 font-semibold text-emerald-800";
  if (status === "included") return "text-emerald-700";
  if (status === "notincluded" || status === "notavailable") return "text-slate-400";
  return "text-slate-700";
}

/**
 * Popup panel for package comparison results.
 * Minimal: title, short summary, compact table, Close.
 */
export default function CompareResultModal({
  open,
  loading,
  error,
  result,
  attributeRows = [],
  onClose,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") onClose?.();
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      style={{
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
        paddingTop: "env(safe-area-inset-top, 0px)",
      }}
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="compare-result-title"
        className="flex max-h-[min(92dvh,92vh)] w-full max-w-4xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-5">
          <div className="min-w-0">
            <h2
              id="compare-result-title"
              className="text-lg font-bold tracking-tight text-slate-900"
            >
              Price comparison
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              {result?.serviceType
                ? `${result.serviceType} packages`
                : "Selected packages side by side"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
            aria-label="Close comparison"
          >
            ✕
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          {loading ? (
            <LoadingInline label="Comparing packages…" />
          ) : error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          ) : result ? (
            <div className="space-y-4">
              {result.summary ? (
                <p className="rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-600">
                  {result.summary}
                </p>
              ) : null}

              {/* Compact package price cards */}
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {(result.packages || []).map((pkg) => {
                  const isLowest =
                    pkg.package.packageKey === result.lowestPricePackageKey;
                  return (
                    <div
                      key={pkg.package.packageKey}
                      className={`min-w-0 rounded-xl border px-3 py-3 ${
                        isLowest
                          ? "border-emerald-200 bg-emerald-50/60"
                          : "border-slate-200 bg-white"
                      }`}
                    >
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {pkg.package.packageName}
                      </p>
                      <p className="truncate text-xs text-[#0a66c2]">
                        {pkg.package.providerName}
                      </p>
                      <p className="mt-2 text-base font-semibold text-slate-900">
                        {formatMoney(pkg.package.price, pkg.package.currency)}
                      </p>
                      {isLowest ? (
                        <span className="mt-1 inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-800">
                          Lowest price
                        </span>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              {/* Minimal attribute table */}
              {attributeRows.length > 0 ? (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="min-w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="data-grid-head">
                        <th className="sticky left-0 z-10 min-w-[7rem] border-b border-slate-200 px-3 py-2.5 text-xs font-semibold uppercase tracking-wide">
                          Option
                        </th>
                        {(result.packages || []).map((pkg) => (
                          <th
                            key={pkg.package.packageKey}
                            className="min-w-[8.5rem] border-b border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-700"
                          >
                            <span className="line-clamp-2">{pkg.package.packageName}</span>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {attributeRows.map((row) => (
                        <tr key={row.label} className="data-grid-row border-b border-slate-100 last:border-0">
                          <th className="sticky left-0 z-10 bg-white px-3 py-2.5 text-left text-xs font-semibold text-slate-500">
                            {row.label}
                          </th>
                          {row.cells.map((attr, idx) => (
                            <td
                              key={`${row.label}-${idx}`}
                              className={`px-3 py-2.5 ${attributeCellClass(attr)}`}
                            >
                              {attributeDisplay(attr)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No comparison data.</p>
          )}
        </div>

        <div className="flex shrink-0 justify-end gap-2 border-t border-slate-100 bg-slate-50/80 px-4 py-3 sm:px-5">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="inline-flex h-10 items-center justify-center rounded-full border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
