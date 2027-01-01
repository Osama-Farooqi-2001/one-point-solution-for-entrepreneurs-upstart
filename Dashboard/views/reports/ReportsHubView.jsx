import React, { useEffect, useMemo, useState } from "react";
import PageHeader from "../../components/common/PageHeader";
import TablePagination from "../../components/common/TablePagination";
import UsernameAutocomplete from "../../components/reports/UsernameAutocomplete";
import { LoadingInline } from "../../../Constants/LoadingScreen";
import ExportExcelButton from "../../../src/components/ui/ExportExcelButton";
import { getApiErrorMessage } from "../../../src/api/authApi";
import {
  exportReportExcel,
  fetchReportCatalog,
  runReport,
} from "../../../src/api/reportsApi";
import { isAdminRole } from "../../constants/roles";
import { VIEW_KEYS } from "../../constants/views";
import { defaultReportRoute } from "../../constants/reportNav";

function isoDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function monthBounds(value) {
  if (!value) return { fromDate: "", toDate: "" };
  const source = new Date(`${value}T00:00:00`);
  const from = new Date(source.getFullYear(), source.getMonth(), 1);
  const to = new Date(source.getFullYear(), source.getMonth() + 1, 0);
  return { fromDate: isoDate(from), toDate: isoDate(to) };
}

function DateField({ label, value, onChange, readOnly = false, placeholder }) {
  const [focused, setFocused] = useState(false);
  const showPlaceholder = !value && !focused;

  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-slate-700">{label}</span>
      <span className="relative block">
        <input
          type="date"
          value={value || ""}
          onChange={onChange}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          readOnly={readOnly}
          className={`report-date-input h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm read-only:bg-slate-50 ${
            showPlaceholder ? "is-empty" : "text-slate-800"
          }`}
        />
        {showPlaceholder ? (
          <span className="report-date-placeholder pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm">
            {placeholder}
          </span>
        ) : null}
      </span>
    </label>
  );
}

function humanize(column) {
  return String(column || "")
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim();
}

function formatCell(value) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date.toLocaleString();
  }
  return String(value);
}

const DATELESS_REPORTS = new Set([
  "stock-balance",
  "service-listings",
  "ratings",
  "pending-verification",
  "provider-pricing",
]);

const PAGE_SIZE = 10;

function usesDates(report) {
  return Boolean(report?.monthly) || !DATELESS_REPORTS.has(report?.key);
}

function emptyFilters(report, username, isAdmin) {
  const filters = {
    username: isAdmin ? "" : username || "",
    fromDate: "",
    toDate: "",
  };
  (report?.filters || []).forEach((filter) => {
    filters[filter.key] = filter.type === "bool" ? "" : "";
  });
  return filters;
}

export default function ReportsHubView({ auth, viewParams, navigateToView }) {
  const isAdmin = isAdminRole(auth?.role, auth?.isSuperAdmin);
  const [catalog, setCatalog] = useState([]);
  const [activeKey, setActiveKey] = useState("");
  const [filters, setFilters] = useState({});
  const [result, setResult] = useState(null);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [running, setRunning] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);

  const requestedKey = viewParams?.report || "";
  const active = useMemo(
    () => catalog.find((item) => item.key === activeKey) || null,
    [catalog, activeKey]
  );

  const queryParams = useMemo(() => {
    if (!active) return {};
    const params = {
      username: isAdmin ? filters.username : auth?.username,
      fromDate: filters.fromDate,
      toDate: filters.toDate,
    };
    (active.filters || []).forEach((filter) => {
      const value = filters[filter.key];
      if (value === "" || value === undefined) return;
      params[filter.key] = filter.type === "bool" ? value === "true" : value;
    });
    return params;
  }, [active, auth?.username, filters, isAdmin]);

  const generate = async (report = active, nextFilters = filters) => {
    if (!report) return;
    setRunning(true);
    setError("");
    try {
      const params = {
        username: isAdmin ? nextFilters.username : auth?.username,
        fromDate: nextFilters.fromDate,
        toDate: nextFilters.toDate,
      };
      (report.filters || []).forEach((filter) => {
        const value = nextFilters[filter.key];
        if (value === "" || value === undefined) return;
        params[filter.key] = filter.type === "bool" ? value === "true" : value;
      });
      const data = await runReport(report.key, params);
      setResult(data);
      setPage(1);
    } catch (err) {
      setResult(null);
      setPage(1);
      setError(getApiErrorMessage(err, "Unable to generate this report."));
    } finally {
      setRunning(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    setLoadingCatalog(true);
    fetchReportCatalog()
      .then((items) => {
        if (cancelled) return;
        setCatalog(items);
        const requested = items.find((item) => item.key === requestedKey) || items[0] || null;
        setActiveKey(requested?.key || "");
        const next = emptyFilters(requested, auth?.username, isAdmin);
        setFilters(next);
        setResult(null);
        if (requested?.key && (requested.key !== requestedKey || !viewParams?.group)) {
          const route = defaultReportRoute(auth?.role, auth?.isSuperAdmin, requested.key);
          navigateToView?.(VIEW_KEYS.REPORTS, {
            report: requested.key,
            group: viewParams?.group || route?.group || "",
          });
        }
      })
      .catch((err) => {
        if (!cancelled) setError(getApiErrorMessage(err, "Unable to load reports."));
      })
      .finally(() => {
        if (!cancelled) setLoadingCatalog(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth?.username, isAdmin]);

  const selectReport = (key) => {
    const report = catalog.find((item) => item.key === key);
    setActiveKey(key);
    const next = emptyFilters(report, auth?.username, isAdmin);
    setFilters(next);
    setResult(null);
    setPage(1);
    setError("");
  };

  useEffect(() => {
    if (!requestedKey || catalog.length === 0 || requestedKey === activeKey) return;
    if (!catalog.some((item) => item.key === requestedKey)) return;
    selectReport(requestedKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestedKey, catalog]);

  const updateFilter = (key, value) => {
    setFilters((prev) => {
      if (key === "fromDate" && active?.monthly) {
        return { ...prev, ...monthBounds(value) };
      }
      return { ...prev, [key]: value };
    });
  };

  const handleExport = async () => {
    if (!active) return;
    setExporting(true);
    setError("");
    try {
      await exportReportExcel(active.key, queryParams);
    } catch (err) {
      setError(err.message || "Unable to export report.");
    } finally {
      setExporting(false);
    }
  };

  const columns = result?.columns?.length
    ? result.columns
    : result?.rows?.[0]
      ? Object.keys(result.rows[0])
      : [];

  const allRows = result?.rows || [];
  const totalRows = allRows.length;
  const totalPages = Math.max(1, Math.ceil(totalRows / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const pageRows = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return allRows.slice(start, start + PAGE_SIZE);
  }, [allRows, safePage]);

  useEffect(() => {
    if (page !== safePage) setPage(safePage);
  }, [page, safePage]);

  return (
    <>
      <PageHeader
        title="Reports"
        icon="trending-up"
        subtitle="Choose a report from the sidebar, enter a username if needed, set the dates, then generate."
      />

      {loadingCatalog ? <LoadingInline label="Loading reports…" /> : null}
      {error ? <p className="mb-3 text-sm text-red-600">{error}</p> : null}

      {!loadingCatalog && catalog.length === 0 ? (
        <p className="text-sm text-slate-500">No reports are available for this account.</p>
      ) : null}

      {catalog.length > 0 ? (
        <div className="space-y-4">
          {active ? (
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="mb-4">
                <h3 className="text-base font-semibold text-slate-900">{active.title}</h3>
                <p className="mt-1 text-sm text-slate-500">{active.description}</p>
              </div>

              <form
                className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  generate();
                }}
              >
                {active.usernameFilter ? (
                  isAdmin ? (
                    <UsernameAutocomplete
                      label={active.usernameLabel || "Username"}
                      value={filters.username || ""}
                      onChange={(value) => updateFilter("username", value)}
                      placeholder={active.usernamePlaceholder || "amna.salman"}
                    />
                  ) : (
                    <label className="block text-sm">
                      <span className="mb-1 block font-medium text-slate-700">
                        {active.usernameLabel || "Username"}
                      </span>
                      <input
                        type="text"
                        value={filters.username || ""}
                        readOnly
                        placeholder={active.usernamePlaceholder || "amna.salman"}
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 placeholder:text-slate-400 read-only:bg-slate-50"
                      />
                    </label>
                  )
                ) : null}

                {usesDates(active) ? (
                  <>
                    <DateField
                      label="From date"
                      value={filters.fromDate}
                      placeholder="Select from date"
                      onChange={(e) => updateFilter("fromDate", e.target.value)}
                    />
                    <DateField
                      label="To date"
                      value={filters.toDate}
                      placeholder={active.monthly ? "Month end fills automatically" : "Select to date"}
                      readOnly={Boolean(active.monthly)}
                      onChange={(e) => updateFilter("toDate", e.target.value)}
                    />
                  </>
                ) : null}

                {(active.filters || []).map((filter) => (
                  <label key={filter.key} className="block text-sm">
                    <span className="mb-1 block font-medium text-slate-700">{filter.label}</span>
                    {filter.type === "select" || filter.type === "bool" ? (
                      <select
                        value={filters[filter.key] ?? ""}
                        onChange={(e) => updateFilter(filter.key, e.target.value)}
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800"
                      >
                        <option value="">All</option>
                        {filter.type === "bool" ? (
                          <>
                            <option value="true">Yes</option>
                            <option value="false">No</option>
                          </>
                        ) : (
                          (filter.options || []).map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))
                        )}
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={filters[filter.key] ?? ""}
                        onChange={(e) => updateFilter(filter.key, e.target.value)}
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 placeholder:text-slate-400"
                      />
                    )}
                  </label>
                ))}

                <div className="flex items-end gap-2 md:col-span-2 xl:col-span-4">
                  <button
                    type="submit"
                    disabled={running}
                    className="inline-flex h-10 items-center rounded-xl bg-[#0a66c2] px-4 text-sm font-semibold text-white hover:bg-[#004182] disabled:opacity-50"
                  >
                    {running ? "Generating…" : "Generate report"}
                  </button>
                  <ExportExcelButton
                    onClick={handleExport}
                    disabled={exporting || running || !result}
                  />
                </div>
              </form>
            </section>
          ) : null}

          {running ? <LoadingInline label="Generating report…" /> : null}

          {result && !running ? (
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="data-grid-toolbar flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
                <p className="text-sm font-semibold text-slate-800">{result.title}</p>
                <p className="text-sm text-slate-500">
                  {result.count ?? result.rows?.length ?? 0} row
                  {(result.count ?? result.rows?.length ?? 0) === 1 ? "" : "s"}
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead>
                    <tr className="data-grid-head border-b border-slate-200 text-[11px] uppercase tracking-[0.08em]">
                      {columns.map((column) => (
                        <th key={column} className="whitespace-nowrap px-4 py-3 font-semibold">
                          {humanize(column)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pageRows.map((row, index) => (
                      <tr key={`${safePage}-${index}`} className="data-grid-row">
                        {columns.map((column) => (
                          <td key={column} className="whitespace-nowrap px-4 py-3 text-slate-700">
                            {formatCell(row[column] ?? row[column?.charAt(0)?.toLowerCase() + column?.slice(1)])}
                          </td>
                        ))}
                      </tr>
                    ))}
                    {totalRows === 0 ? (
                      <tr>
                        <td
                          colSpan={Math.max(columns.length, 1)}
                          className="px-4 py-10 text-center text-sm text-slate-500"
                        >
                          No rows matched these filters.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
              <TablePagination
                page={safePage}
                totalPages={totalPages}
                totalItems={totalRows}
                pageSize={PAGE_SIZE}
                onPageChange={setPage}
                itemLabel="rows"
              />
            </section>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
