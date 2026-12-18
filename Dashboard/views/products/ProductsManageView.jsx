import React, { useCallback, useEffect, useMemo, useState } from "react";
import PageHeader from "../../components/common/PageHeader";
import LowStockBadge from "../../components/marketplace/LowStockBadge";
import ProductStatusBadge, {
  productStatusInfo,
} from "../../components/products/ProductStatusBadge";
import ConfirmDialog from "../../../src/components/ui/ConfirmDialog";
import AppIcon from "../../../src/components/ui/AppIcon";
import { LoadingInline } from "../../../Constants/LoadingScreen";
import { useToast } from "../../../src/components/ui/ToastProvider";
import { VIEW_KEYS } from "../../constants/views";
import {
  activateVendorProduct,
  applyProductActiveState,
  bulkActivateVendorProducts,
  bulkDeactivateVendorProducts,
  canToggleProductActive,
  deactivateVendorProduct,
  deleteVendorProduct,
  fetchManagedProducts,
} from "../../../src/api/vendorProductsApi";
import { resolveMediaUrl } from "../../../src/utils/profileUtils";
import { isAdminRole } from "../../constants/roles";
import TablePagination from "../../components/common/TablePagination";

const PAGE_SIZE = 15;
const VIEW_MODE_KEY = "upstart:products-manage-view-mode";
const VIEW_MODES = [
  { id: "cards", label: "Cards", icon: "layout-grid" },
  { id: "list", label: "List", icon: "list" },
  { id: "table", label: "Table", icon: "table-2" },
];

const STATUS_FILTERS = [
  { value: "", label: "All statuses" },
  { value: "active", label: "Active" },
  { value: "draft", label: "Draft" },
  { value: "inactive", label: "Inactive" },
];

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1560393464-5c69a73c5770?w=600&q=80";

function isLive(product) {
  return product?.isActive === true || productStatusInfo(product).key === "active";
}

function productCover(product) {
  return resolveMediaUrl(product?.images?.[0]) || FALLBACK_IMAGE;
}

function readStoredViewMode() {
  try {
    const raw = localStorage.getItem(VIEW_MODE_KEY);
    if (VIEW_MODES.some((m) => m.id === raw)) return raw;
  } catch {
    /* ignore */
  }
  return "table";
}

function VisibilitySwitch({ live, canToggle, busy, onToggle }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={live}
      disabled={!canToggle || busy}
      title={
        !canToggle
          ? "Not eligible to toggle in this status"
          : live
            ? "Deactivate listing"
            : "Activate listing"
      }
      onClick={onToggle}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition disabled:cursor-not-allowed disabled:opacity-40 ${
        live ? "bg-emerald-600" : "bg-slate-300"
      }`}
    >
      <span
        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
          live ? "translate-x-5" : "translate-x-0.5"
        }`}
      />
    </button>
  );
}

export default function ProductsManageView({ navigateToView, auth }) {
  const { showToast } = useToast();
  const isAdmin = isAdminRole(auth?.role, auth?.isSuperAdmin);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [viewMode, setViewMode] = useState(readStoredViewMode);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(() => new Set());
  const [busyId, setBusyId] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deactivateTarget, setDeactivateTarget] = useState(null);
  const [toggling, setToggling] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_MODE_KEY, viewMode);
    } catch {
      /* ignore */
    }
  }, [viewMode]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setProducts(await fetchManagedProducts());
      setSelected(new Set());
    } catch (err) {
      showToast(err?.message || "Unable to load products.", { tone: "error" });
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (statusFilter && productStatusInfo(p).key !== statusFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.sku || "").toLowerCase().includes(q) ||
        (p.category || "").toLowerCase().includes(q) ||
        (isAdmin && (p.vendorName || "").toLowerCase().includes(q))
      );
    });
  }, [products, search, statusFilter, isAdmin]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, viewMode]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);

  useEffect(() => {
    if (page !== safePage) setPage(safePage);
  }, [page, safePage]);

  const pageProducts = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage]);

  const allFilteredSelected =
    pageProducts.length > 0 && pageProducts.every((p) => selected.has(String(p.id)));

  const go = (view, params) => navigateToView?.(view, params);

  const toggleSelect = (id) => {
    const key = String(id);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleSelectAllFiltered = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        pageProducts.forEach((p) => next.delete(String(p.id)));
      } else {
        pageProducts.forEach((p) => next.add(String(p.id)));
      }
      return next;
    });
  };

  const patchLocal = (id, active) => {
    setProducts((prev) =>
      prev.map((p) =>
        String(p.id) === String(id) ? applyProductActiveState(p, active) : p
      )
    );
  };

  const runActivate = async (product) => {
    if (!canToggleProductActive(product)) {
      showToast("This product cannot be activated in its current status.", {
        tone: "error",
      });
      return;
    }
    setBusyId(product.id);
    try {
      await activateVendorProduct(product.id);
      patchLocal(product.id, true);
      showToast(`"${product.name}" is now active on the marketplace.`);
    } catch (err) {
      showToast(err?.message || "Unable to activate product.", { tone: "error" });
    } finally {
      setBusyId(null);
    }
  };

  const confirmDeactivate = async () => {
    if (!deactivateTarget) return;
    setToggling(true);
    try {
      await deactivateVendorProduct(deactivateTarget.id);
      patchLocal(deactivateTarget.id, false);
      showToast(`"${deactivateTarget.name}" is now inactive.`);
      setDeactivateTarget(null);
    } catch (err) {
      showToast(err?.message || "Unable to deactivate product.", { tone: "error" });
    } finally {
      setToggling(false);
    }
  };

  const runBulk = async (active) => {
    const ids = [...selected].map(Number).filter((n) => Number.isFinite(n));
    if (!ids.length) return;
    setBulkBusy(true);
    try {
      if (active) await bulkActivateVendorProducts(ids);
      else await bulkDeactivateVendorProducts(ids);
      setProducts((prev) =>
        prev.map((p) =>
          selected.has(String(p.id)) ? applyProductActiveState(p, active) : p
        )
      );
      setSelected(new Set());
      showToast(
        active
          ? `${ids.length} product(s) activated.`
          : `${ids.length} product(s) deactivated.`
      );
    } catch (err) {
      showToast(err?.message || "Bulk update failed.", { tone: "error" });
    } finally {
      setBulkBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteVendorProduct(deleteTarget.id);
      setProducts((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      setSelected((prev) => {
        const next = new Set(prev);
        next.delete(String(deleteTarget.id));
        return next;
      });
      showToast(`Deleted "${deleteTarget.name}".`);
      setDeleteTarget(null);
    } catch (err) {
      showToast(err?.message || "Unable to delete product.", { tone: "error" });
    } finally {
      setDeleting(false);
    }
  };

  const renderActions = (p, { compact = false } = {}) => {
    const live = isLive(p);
    const canToggle = canToggleProductActive(p);
    const rowBusy = busyId === p.id;
    const btn = compact
      ? "rounded-full border px-2.5 py-1 text-[11px] font-semibold"
      : "rounded-full border px-3 py-1.5 text-xs font-semibold";

    return (
      <div className={`flex flex-wrap gap-2 ${compact ? "" : "justify-end"}`}>
        <button
          type="button"
          onClick={() => go(VIEW_KEYS.PRODUCTS_DETAIL, { productId: p.id })}
          className={`${btn} border-slate-300 text-slate-700 hover:bg-white`}
        >
          View
        </button>
        <button
          type="button"
          onClick={() => go(VIEW_KEYS.PRODUCTS_NEW, { productId: p.id })}
          className={`${btn} border-blue-300 text-blue-700 hover:bg-blue-50`}
        >
          Edit
        </button>
        {canToggle && live ? (
          <button
            type="button"
            disabled={rowBusy}
            onClick={() => setDeactivateTarget(p)}
            className={`${btn} border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-50`}
          >
            Deactivate
          </button>
        ) : null}
        {canToggle && !live ? (
          <button
            type="button"
            disabled={rowBusy}
            onClick={() => runActivate(p)}
            className="rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            Activate
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => setDeleteTarget(p)}
          className={`${btn} border-red-300 text-red-700 hover:bg-red-50`}
        >
          Delete
        </button>
      </div>
    );
  };

  const emptyMessage =
    products.length === 0
      ? "You have no products yet. Add your first product to get started."
      : "No products match your filters.";

  const pagination =
    filtered.length === 0 ? null : (
      <TablePagination
        page={safePage}
        totalPages={totalPages}
        totalItems={filtered.length}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
        itemLabel="products"
      />
    );

  return (
    <>
      <PageHeader
        title={isAdmin ? "All Products" : "My Products"}
        icon="package"
        subtitle=""
      />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={
            isAdmin
              ? "Search name, SKU, category, or vendor…"
              : "Search name, SKU, or category…"
          }
          className="h-10 min-w-0 flex-1 rounded-full border border-slate-300 bg-white px-4 text-sm focus:border-[#0a66c2] focus:outline-none focus:ring-1 focus:ring-[#0a66c2]"
        />
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-full border border-slate-300 bg-white px-4 text-sm"
          >
            {STATUS_FILTERS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>

          <div
            className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-1"
            role="group"
            aria-label="Product view style"
          >
            {VIEW_MODES.map((mode) => {
              const active = viewMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setViewMode(mode.id)}
                  aria-pressed={active}
                  title={mode.label}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition ${
                    active
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <AppIcon name={mode.icon} size="sm" />
                  <span className="hidden sm:inline">{mode.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => go(VIEW_KEYS.PRODUCTS_NEW)}
            className="h-10 rounded-full bg-[#0a66c2] px-5 text-sm font-semibold text-white hover:bg-[#004182]"
          >
            + Add product
          </button>
        </div>
      </div>

      {selected.size > 0 ? (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
          <span className="font-semibold text-slate-800">
            {selected.size} selected
          </span>
          <button
            type="button"
            disabled={bulkBusy}
            onClick={() => runBulk(true)}
            className="rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            Activate
          </button>
          <button
            type="button"
            disabled={bulkBusy}
            onClick={() => runBulk(false)}
            className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-white disabled:opacity-50"
          >
            Deactivate
          </button>
          <button
            type="button"
            disabled={bulkBusy}
            onClick={() => setSelected(new Set())}
            className="rounded-full px-3 py-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
          >
            Clear
          </button>
        </div>
      ) : null}

      {loading ? (
        <LoadingInline label="Loading products…" />
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center text-sm text-slate-500">
          {emptyMessage}
        </div>
      ) : viewMode === "cards" ? (
        <>
          <div className="mb-3 flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={allFilteredSelected}
              onChange={toggleSelectAllFiltered}
              aria-label="Select all products on this page"
              className="h-4 w-4 rounded border-slate-300"
            />
            <span>Select page</span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {pageProducts.map((p) => {
              const live = isLive(p);
              const canToggle = canToggleProductActive(p);
              const rowBusy = busyId === p.id;
              return (
                <article
                  key={p.id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md"
                >
                  <div className="relative aspect-[4/3] bg-slate-100">
                    <img
                      src={productCover(p)}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    <label className="absolute left-2.5 top-2.5 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/70 bg-white/90 shadow-sm">
                      <input
                        type="checkbox"
                        checked={selected.has(String(p.id))}
                        onChange={() => toggleSelect(p.id)}
                        aria-label={`Select ${p.name}`}
                        className="h-4 w-4 rounded border-slate-300"
                      />
                    </label>
                    <div className="absolute right-2.5 top-2.5">
                      <ProductStatusBadge product={p} />
                    </div>
                  </div>
                  <div className="space-y-3 p-3.5">
                    <div>
                      <h3 className="line-clamp-2 text-sm font-semibold text-slate-900">
                        {p.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500">{p.category || "—"}</p>
                      {isAdmin ? (
                        <p className="mt-1 text-xs font-medium text-slate-600">
                          {p.vendorName || "—"}
                        </p>
                      ) : null}
                      <p className="mt-1 font-mono text-[11px] text-slate-500">
                        {p.sku || "—"}
                      </p>
                    </div>
                    <div className="flex items-end justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold tabular-nums text-slate-900">
                          PKR {Number(p.price).toLocaleString("en-PK")}
                        </p>
                        <div className="mt-1 flex items-center gap-2">
                          <span className="text-xs tabular-nums text-slate-600">
                            Stock {p.stock}
                          </span>
                          <LowStockBadge product={p} hideInStock />
                        </div>
                      </div>
                      <VisibilitySwitch
                        live={live}
                        canToggle={canToggle}
                        busy={rowBusy}
                        onToggle={() => {
                          if (!canToggle || rowBusy) return;
                          if (live) setDeactivateTarget(p);
                          else runActivate(p);
                        }}
                      />
                    </div>
                    {renderActions(p, { compact: true })}
                  </div>
                </article>
              );
            })}
          </div>
          <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {pagination}
          </div>
        </>
      ) : viewMode === "list" ? (
        <>
          <div className="mb-3 flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={allFilteredSelected}
              onChange={toggleSelectAllFiltered}
              aria-label="Select all products on this page"
              className="h-4 w-4 rounded border-slate-300"
            />
            <span>Select page</span>
          </div>
          <div className="space-y-2">
            {pageProducts.map((p) => {
              const live = isLive(p);
              const canToggle = canToggleProductActive(p);
              const rowBusy = busyId === p.id;
              return (
                <article
                  key={p.id}
                  className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:flex-row sm:items-center sm:gap-4"
                >
                  <input
                    type="checkbox"
                    checked={selected.has(String(p.id))}
                    onChange={() => toggleSelect(p.id)}
                    aria-label={`Select ${p.name}`}
                    className="h-4 w-4 shrink-0 rounded border-slate-300 self-start sm:self-center"
                  />
                  <img
                    src={productCover(p)}
                    alt=""
                    loading="lazy"
                    className="h-16 w-16 shrink-0 rounded-xl bg-slate-100 object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-sm font-semibold text-slate-900">
                        {p.name}
                      </h3>
                      <ProductStatusBadge product={p} />
                      <LowStockBadge product={p} hideInStock />
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {p.category || "—"}
                      {isAdmin ? ` · ${p.vendorName || "—"}` : ""}
                      {` · ${p.sku || "—"}`}
                    </p>
                    <p className="mt-1 text-sm font-semibold tabular-nums text-slate-900">
                      PKR {Number(p.price).toLocaleString("en-PK")}
                      <span className="ml-2 font-normal text-slate-500">
                        Stock {p.stock}
                      </span>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                    <VisibilitySwitch
                      live={live}
                      canToggle={canToggle}
                      busy={rowBusy}
                      onToggle={() => {
                        if (!canToggle || rowBusy) return;
                        if (live) setDeactivateTarget(p);
                        else runActivate(p);
                      }}
                    />
                    {renderActions(p, { compact: true })}
                  </div>
                </article>
              );
            })}
          </div>
          <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {pagination}
          </div>
        </>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={allFilteredSelected}
                      onChange={toggleSelectAllFiltered}
                      aria-label="Select all filtered products"
                      className="h-4 w-4 rounded border-slate-300"
                    />
                  </th>
                  <th className="px-4 py-3 font-semibold">Product</th>
                  {isAdmin ? (
                    <th className="px-4 py-3 font-semibold">Vendor</th>
                  ) : null}
                  <th className="px-4 py-3 font-semibold">SKU</th>
                  <th className="px-4 py-3 font-semibold">Price</th>
                  <th className="px-4 py-3 font-semibold">Stock</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Visibility</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pageProducts.map((p) => {
                  const live = isLive(p);
                  const canToggle = canToggleProductActive(p);
                  const rowBusy = busyId === p.id;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={selected.has(String(p.id))}
                          onChange={() => toggleSelect(p.id)}
                          aria-label={`Select ${p.name}`}
                          className="h-4 w-4 rounded border-slate-300"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={productCover(p)}
                            alt=""
                            className="h-10 w-10 rounded-lg border border-slate-200 object-cover"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-900">
                              {p.name}
                            </p>
                            <p className="text-xs text-slate-500">{p.category}</p>
                          </div>
                        </div>
                      </td>
                      {isAdmin ? (
                        <td className="px-4 py-3 text-xs font-medium text-slate-600">
                          {p.vendorName || "—"}
                        </td>
                      ) : null}
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">
                        {p.sku || "—"}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-slate-900">
                        PKR {Number(p.price).toLocaleString("en-PK")}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="tabular-nums text-slate-800">
                            {p.stock}
                          </span>
                          <LowStockBadge product={p} hideInStock />
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <ProductStatusBadge product={p} />
                      </td>
                      <td className="px-4 py-3">
                        <VisibilitySwitch
                          live={live}
                          canToggle={canToggle}
                          busy={rowBusy}
                          onToggle={() => {
                            if (!canToggle || rowBusy) return;
                            if (live) setDeactivateTarget(p);
                            else runActivate(p);
                          }}
                        />
                      </td>
                      <td className="px-4 py-3">{renderActions(p)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {pagination}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete product?"
        message={
          deleteTarget
            ? `"${deleteTarget.name}" will be permanently removed. This cannot be undone.`
            : ""
        }
        confirmLabel="Delete"
        tone="danger"
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => !deleting && setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deactivateTarget)}
        title="Deactivate product?"
        message={
          deactivateTarget
            ? `"${deactivateTarget.name}" will be hidden from the marketplace. You can activate it again later.`
            : ""
        }
        confirmLabel="Deactivate"
        busy={toggling}
        onConfirm={confirmDeactivate}
        onCancel={() => !toggling && setDeactivateTarget(null)}
      />
    </>
  );
}
