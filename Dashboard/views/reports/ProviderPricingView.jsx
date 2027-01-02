import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PageHeader from "../../components/common/PageHeader";
import TablePagination from "../../components/common/TablePagination";
import AppIcon from "../../../src/components/ui/AppIcon";
import ExportExcelButton from "../../../src/components/ui/ExportExcelButton";
import { LoadingInline } from "../../../Constants/LoadingScreen";
import {
  EmptyRow,
  GridToolbar,
  RoleChip,
  UserCell,
} from "../../components/verification/VerificationGridParts";
import {
  ACTION_BUTTON,
  CELL,
  HEAD_CELL,
} from "../../components/verification/verificationGridUtils";
import { exportReportExcel, runReport } from "../../../src/api/reportsApi";
import { getApiErrorMessage } from "../../../src/api/authApi";
import { fetchMentorPackages } from "../../../src/api/profilesApi";

const REPORT_KEY = "provider-pricing";
const ROLES = ["Mentor", "Marketing", "Courier"];
const PAGE_SIZE = 10;

/** The API may return column names as written in SQL or camel-cased. */
function toRow(raw) {
  const read = (name) => raw[name] ?? raw[name.charAt(0).toLowerCase() + name.slice(1)];
  return {
    role: read("ProviderRole") || "",
    userName: read("UserName") || "",
    fullName: String(read("FullName") || "").trim(),
    email: read("Email") || "",
    service: read("ServiceTitle") || "—",
    packageName: read("Package") || "—",
    price: Number(read("PricePKR") ?? raw.pricePKR ?? 0),
    unit: read("PriceUnit") || "",
    days: read("DeliveryDays"),
  };
}

const money = (value) => `PKR ${Number(value || 0).toLocaleString()}`;
const delivery = (days) => (days ? `${days} day${Number(days) === 1 ? "" : "s"}` : "—");

const priceRange = (packages) => {
  const prices = packages.map((p) => p.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return min === max ? money(min) : `${money(min)} to ${money(max)}`;
};

/** One entry per provider and role, holding all of their packages. */
function groupByProvider(rows) {
  const groups = new Map();
  rows.forEach((row) => {
    const key = `${row.role}|${row.userName}`;
    if (!groups.has(key)) {
      groups.set(key, {
        key,
        role: row.role,
        userName: row.userName,
        fullName: row.fullName,
        email: row.email,
        packages: [],
      });
    }
    groups.get(key).packages.push(row);
  });
  return [...groups.values()];
}

const titleKey = (value) => String(value || "").trim().toLowerCase();

function DetailsModal({ provider, onClose }) {
  const { packages, userName } = provider;
  // The report has no descriptions, so read them from the provider's public packages.
  const [published, setPublished] = useState(null);

  useEffect(() => {
    let active = true;
    fetchMentorPackages(userName).then((list) => {
      if (active) setPublished(list);
    });
    return () => {
      active = false;
    };
  }, [userName]);

  const describe = (item) => {
    if (!published) return "Loading description…";
    const sameTitle = published.filter((p) => titleKey(p.title) === titleKey(item.service));
    const match = sameTitle.find((p) => p.price === item.price) ?? sameTitle[0];
    return match?.description?.trim() || "No description available.";
  };

  useEffect(() => {
    const onKey = (event) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pricing details"
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 p-4 sm:p-5">
          <div className="min-w-0">
            <h3 className="break-words text-lg font-semibold text-slate-900">
              {provider.fullName || provider.userName}
            </h3>
            <p className="mb-2 break-all text-sm text-slate-500">
              {provider.userName} · {provider.email || "—"}
            </p>
            <RoleChip role={provider.role} />
          </div>
          <button type="button" onClick={onClose} className={ACTION_BUTTON} aria-label="Close">
            <AppIcon name="x" size="xs" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 sm:p-5">
          <p className="mb-3 text-sm text-slate-600">
            {packages.length} package{packages.length === 1 ? "" : "s"} · {priceRange(packages)}
          </p>
          <ul className="space-y-3">
            {packages.map((item, index) => (
              <li
                key={index}
                className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 p-4"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900">{item.packageName}</p>
                  <p className="break-words text-xs text-slate-500">
                    {item.service} · Delivery: {delivery(item.days)}
                  </p>
                  <p className="mt-2 whitespace-pre-line break-words text-sm text-slate-700">
                    {describe(item)}
                  </p>
                </div>
                <p className="shrink-0 text-right">
                  <span className="block text-lg font-semibold tabular-nums text-slate-900">
                    {money(item.price)}
                  </span>
                  {item.unit ? <span className="text-xs text-slate-500">per {item.unit}</span> : null}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export default function ProviderPricingView() {
  const [rows, setRows] = useState([]);
  const [role, setRole] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const requestRef = useRef(0);

  const load = useCallback(async () => {
    const request = ++requestRef.current;
    setLoading(true);
    setError("");
    try {
      const data = await runReport(REPORT_KEY, { roleName: role });
      if (request === requestRef.current) setRows((data?.rows || []).map(toRow));
    } catch (err) {
      if (request !== requestRef.current) return;
      setRows([]);
      setError(getApiErrorMessage(err, "Unable to load provider pricing."));
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }, [role]);

  useEffect(() => {
    load();
  }, [load]);

  const providers = useMemo(() => groupByProvider(rows), [rows]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return providers;
    return providers.filter((provider) =>
      [
        provider.fullName,
        provider.userName,
        provider.email,
        ...provider.packages.flatMap((item) => [item.service, item.packageName]),
      ].some((value) => String(value).toLowerCase().includes(needle))
    );
  }, [providers, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleExport = async () => {
    setExporting(true);
    setError("");
    try {
      await exportReportExcel(REPORT_KEY, { roleName: role });
    } catch (err) {
      setError(err.message || "Unable to export report.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Provider pricing"
        icon="circle-dollar-sign"
        subtitle="Package prices of mentors, marketing and courier providers."
      />
      {error ? <p className="mb-3 text-sm text-red-600">{error}</p> : null}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <GridToolbar
          title="Pricing list"
          shown={filtered.length}
          total={providers.length}
          search={search}
          onSearch={(value) => {
            setSearch(value);
            setPage(1);
          }}
          onRefresh={load}
          refreshing={loading}
          placeholder="Search provider or package"
        >
          <select
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by provider role"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All roles</option>
            {ROLES.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <ExportExcelButton onClick={handleExport} disabled={exporting || loading} />
        </GridToolbar>

        {loading ? (
          <LoadingInline label="Loading pricing…" />
        ) : (
          <>
            <div className="table-scroll">
              <table className="w-full min-w-[48rem] border-collapse text-left">
                <thead>
                  <tr className="data-grid-head border-b border-slate-200">
                    {["Provider", "Role", "Packages", "Price"].map((label) => (
                      <th key={label} className={HEAD_CELL}>
                        {label}
                      </th>
                    ))}
                    <th className={`${HEAD_CELL} text-right`}>Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pageRows.map((row) => (
                    <tr key={row.key} className="data-grid-row">
                      <td className={CELL}>
                        <UserCell
                          name={row.fullName || row.userName}
                          email={row.email}
                          onOpen={() => setSelected(row)}
                        />
                      </td>
                      <td className={CELL}>
                        <RoleChip role={row.role} />
                      </td>
                      <td className={`${CELL} text-sm text-slate-700`}>
                        {row.packages.map((item) => item.packageName).join(", ")}
                      </td>
                      <td
                        className={`${CELL} whitespace-nowrap text-sm font-semibold tabular-nums text-slate-900`}
                      >
                        {priceRange(row.packages)}
                      </td>
                      <td className={`${CELL} text-right`}>
                        <button type="button" onClick={() => setSelected(row)} className={ACTION_BUTTON}>
                          <AppIcon name="eye" size="xs" />
                          Details
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filtered.length === 0 ? (
                    <EmptyRow
                      colSpan={5}
                      icon="circle-dollar-sign"
                      title="No pricing found"
                      hint="Try another role or search."
                    />
                  ) : null}
                </tbody>
              </table>
            </div>
            <TablePagination
              page={safePage}
              totalPages={totalPages}
              totalItems={filtered.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
              itemLabel="providers"
            />
          </>
        )}
      </div>

      {selected ? (
        <DetailsModal provider={selected} onClose={() => setSelected(null)} />
      ) : null}
    </>
  );
}
