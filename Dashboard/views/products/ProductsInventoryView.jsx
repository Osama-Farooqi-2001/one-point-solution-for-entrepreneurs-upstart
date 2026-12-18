import React, { useCallback, useEffect, useMemo, useState } from "react";
import PageHeader from "../../components/common/PageHeader";
import LowStockBadge from "../../components/marketplace/LowStockBadge";
import ModalShell from "../../components/products/ModalShell";
import { LoadingInline } from "../../../Constants/LoadingScreen";
import AppIcon from "../../../src/components/ui/AppIcon";
import { useToast } from "../../../src/components/ui/ToastProvider";
import { VIEW_KEYS } from "../../constants/views";
import {
  adjustProductInventory,
  fetchManagedProducts,
} from "../../../src/api/vendorProductsApi";
import { isLowStock, isOutOfStock } from "../../../src/api/marketplaceApi";
import { resolveMediaUrl } from "../../../src/utils/profileUtils";

const VIEW_MODE_KEY = "upstart:inventory-view-mode";
const VIEW_MODES = [
  { id: "table", label: "Table", icon: "table-2" },
  { id: "grid", label: "Grid", icon: "layout-grid" },
  { id: "list", label: "List", icon: "list" },
];

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1560393464-5c69a73c5770?w=600&q=80";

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

const TRANSACTION_TYPES = [
  { value: "restock", label: "Restock (add)", sign: 1 },
  { value: "return", label: "Customer return (add)", sign: 1 },
  { value: "sale", label: "Offline sale (remove)", sign: -1 },
  { value: "damage", label: "Damaged / lost (remove)", sign: -1 },
  { value: "adjustment", label: "Manual correction (+/−)", sign: 0 },
];

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0a66c2] focus:outline-none focus:ring-1 focus:ring-[#0a66c2]";

function AdjustModal({ product, onClose, onSaved }) {
  const { showToast } = useToast();
  const [transactionType, setTransactionType] = useState("restock");
  const [direction, setDirection] = useState("add");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const type = TRANSACTION_TYPES.find((t) => t.value === transactionType);
  const sign = type?.sign || (direction === "remove" ? -1 : 1);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    const qty = Number(quantity);
    if (!quantity || !Number.isInteger(qty) || qty <= 0) errs.quantity = "Enter a whole number greater than 0.";
    else if (sign < 0 && qty > product.stock) errs.quantity = `Cannot remove more than current stock (${product.stock}).`;
    if (!reason.trim()) errs.reason = "Reason is required.";
    if (!notes.trim()) errs.notes = "Notes are required for the audit trail.";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setSaving(true);
    try {
      const updated = await adjustProductInventory(product.id, {
        quantityDelta: sign * qty,
        transactionType,
        notes: `${reason.trim()} — ${notes.trim()}`,
      });
      const nextStock =
        updated?.id != null && Number.isFinite(updated.stock) && updated.id === product.id
          ? updated.stock
          : product.stock + sign * qty;
      showToast(`Stock updated for ${product.name}.`);
      onSaved({ ...product, ...(updated?.id != null ? updated : {}), id: product.id, stock: nextStock });
    } catch (err) {
      showToast(err?.message || "Unable to adjust inventory.", { tone: "error" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      open
      title="Adjust inventory"
      subtitle={`${product.name} — current stock ${product.stock}`}
      onClose={() => !saving && onClose()}
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
          Transaction type
          <select
            className={`${inputClass} mt-1.5 normal-case`}
            value={transactionType}
            onChange={(e) => setTransactionType(e.target.value)}
          >
            {TRANSACTION_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </label>

        {type?.sign === 0 && (
          <div className="flex gap-2">
            {["add", "remove"].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDirection(d)}
                className={`flex-1 rounded-lg border px-3 py-2 text-sm font-semibold ${
                  direction === d
                    ? "border-[#0a66c2] bg-blue-50 text-[#0a66c2]"
                    : "border-slate-300 text-slate-600"
                }`}
              >
                {d === "add" ? "Add stock" : "Remove stock"}
              </button>
            ))}
          </div>
        )}

        <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
          Quantity
          <input
            type="number"
            min={1}
            step={1}
            className={`${inputClass} mt-1.5`}
            value={quantity}
            onChange={(e) => {
              setQuantity(e.target.value);
              setErrors((p) => ({ ...p, quantity: undefined }));
            }}
          />
          {errors.quantity && (
            <span className="mt-1 block text-xs font-normal normal-case text-red-600">{errors.quantity}</span>
          )}
        </label>

        <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
          Reason
          <input
            className={`${inputClass} mt-1.5`}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              setErrors((p) => ({ ...p, reason: undefined }));
            }}
            placeholder="e.g. Supplier delivery"
          />
          {errors.reason && (
            <span className="mt-1 block text-xs font-normal normal-case text-red-600">{errors.reason}</span>
          )}
        </label>

        <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
          Notes
          <textarea
            rows={3}
            className={`${inputClass} mt-1.5`}
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value);
              setErrors((p) => ({ ...p, notes: undefined }));
            }}
            placeholder="Details for the inventory audit trail"
          />
          {errors.notes && (
            <span className="mt-1 block text-xs font-normal normal-case text-red-600">{errors.notes}</span>
          )}
        </label>

        <p className="text-xs text-slate-500">
          New stock level:{" "}
          <span className="font-semibold tabular-nums text-slate-800">
            {product.stock + sign * (Number(quantity) || 0)}
          </span>
        </p>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="h-10 rounded-full border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="h-10 rounded-full bg-[#0a66c2] px-5 text-sm font-semibold text-white hover:bg-[#004182] disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save adjustment"}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function InventoryActions({ product, onHistory, onAdjust }) {
  return (
    <div className="flex flex-wrap justify-end gap-2 text-xs font-semibold">
      <button
        type="button"
        onClick={() => onHistory?.(product)}
        className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-slate-700 hover:bg-slate-50"
      >
        History
      </button>
      <button
        type="button"
        onClick={() => onAdjust?.(product)}
        className="rounded-full bg-slate-900 px-3 py-1.5 text-white hover:bg-slate-800"
      >
        Adjust
      </button>
    </div>
  );
}

export default function ProductsInventoryView({ navigateToView }) {
  const { showToast } = useToast();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [lowOnly, setLowOnly] = useState(false);
  const [viewMode, setViewMode] = useState(readStoredViewMode);
  const [adjusting, setAdjusting] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_MODE_KEY, viewMode);
    } catch {
      /* ignore */
    }
  }, [viewMode]);

  const openHistory = useCallback(
    (p) => navigateToView?.(VIEW_KEYS.PRODUCTS_DETAIL, { productId: p.id }),
    [navigateToView]
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setProducts(await fetchManagedProducts());
    } catch (err) {
      showToast(err?.message || "Unable to load inventory.", { tone: "error" });
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const lowCount = useMemo(
    () => products.filter((p) => isLowStock(p) || isOutOfStock(p)).length,
    [products]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => (lowOnly ? isLowStock(p) || isOutOfStock(p) : true))
      .filter(
        (p) =>
          !q || p.name.toLowerCase().includes(q) || (p.sku || "").toLowerCase().includes(q)
      )
      .sort((a, b) => a.stock - b.stock);
  }, [products, search, lowOnly]);

  return (
    <>
      <PageHeader
        title="My Inventory"
        icon="package"
        subtitle=""
      />

      <div className="mb-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => navigateToView?.(VIEW_KEYS.PRODUCTS_NEW)}
          className="rounded-full bg-[#0a66c2] px-5 py-2 text-sm font-semibold text-white hover:bg-[#004182]"
        >
          + Add product
        </button>
        <button
          type="button"
          onClick={() => navigateToView?.(VIEW_KEYS.PRODUCTS_MANAGE)}
          className="rounded-full border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          All products
        </button>
        <button
          type="button"
          onClick={() => navigateToView?.(VIEW_KEYS.PRODUCTS_ORDERS)}
          className="rounded-full border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Orders
        </button>
      </div>

      {lowCount > 0 && (
        <p className="mb-3 text-sm text-amber-800">
          {lowCount} product{lowCount === 1 ? "" : "s"} low or out of stock.
        </p>
      )}

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name or SKU…"
          className="h-10 min-w-0 flex-1 rounded-full border border-slate-300 bg-white px-4 text-sm focus:border-[#0a66c2] focus:outline-none focus:ring-1 focus:ring-[#0a66c2]"
        />
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={lowOnly}
              onChange={(e) => setLowOnly(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            Low / out of stock only
          </label>

          <div
            className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-1"
            role="group"
            aria-label="Inventory view style"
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
        </div>
      </div>

      {loading ? (
        <LoadingInline label="Loading inventory…" />
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center text-sm text-slate-500">
          {lowOnly ? "No low-stock products." : "No products found."}
        </div>
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((p) => {
            const warn = isLowStock(p) || isOutOfStock(p);
            return (
              <article
                key={p.id}
                className={`overflow-hidden rounded-2xl border shadow-sm transition hover:shadow-md ${
                  warn ? "stock-alert-row border-red-200" : "border-slate-200 bg-white"
                }`}
              >
                <div className="relative aspect-[4/3] bg-slate-100">
                  <img
                    src={productCover(p)}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute left-2.5 top-2.5">
                    <LowStockBadge product={p} />
                  </div>
                </div>
                <div className="space-y-3 p-3.5">
                  <div>
                    <h3 className="line-clamp-2 text-sm font-semibold text-slate-900">{p.name}</h3>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-500">{p.sku || "—"}</p>
                  </div>
                  <div className="flex items-end justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        Stock
                      </p>
                      <p
                        className={`text-lg font-bold tabular-nums ${
                          warn ? "text-red-700" : "text-slate-900"
                        }`}
                      >
                        {p.stock}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Threshold {p.lowStockThreshold}
                      </p>
                    </div>
                    <InventoryActions
                      product={p}
                      onHistory={openHistory}
                      onAdjust={setAdjusting}
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : viewMode === "list" ? (
        <div className="space-y-2">
          {filtered.map((p) => {
            const warn = isLowStock(p) || isOutOfStock(p);
            return (
              <article
                key={p.id}
                className={`flex flex-col gap-3 rounded-2xl border p-3 shadow-sm sm:flex-row sm:items-center sm:gap-4 ${
                  warn ? "stock-alert-row border-red-200" : "border-slate-200 bg-white"
                }`}
              >
                <img
                  src={productCover(p)}
                  alt=""
                  loading="lazy"
                  className="h-16 w-16 shrink-0 rounded-xl object-cover bg-slate-100"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate text-sm font-semibold text-slate-900">{p.name}</h3>
                    <LowStockBadge product={p} />
                  </div>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-500">{p.sku || "—"}</p>
                </div>
                <div className="flex flex-wrap items-center gap-4 sm:justify-end">
                  <div className="text-right">
                    <p
                      className={`text-base font-bold tabular-nums ${
                        warn ? "text-red-700" : "text-slate-900"
                      }`}
                    >
                      {p.stock}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Threshold {p.lowStockThreshold}
                    </p>
                  </div>
                  <InventoryActions
                    product={p}
                    onHistory={openHistory}
                    onAdjust={setAdjusting}
                  />
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Product</th>
                  <th className="px-4 py-3 font-semibold">SKU</th>
                  <th className="px-4 py-3 font-semibold">Stock</th>
                  <th className="px-4 py-3 font-semibold">Threshold</th>
                  <th className="px-4 py-3 font-semibold">Level</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => {
                  const warn = isLowStock(p) || isOutOfStock(p);
                  return (
                    <tr
                      key={p.id}
                      className={
                        warn
                          ? "stock-alert-row hover:brightness-[0.98]"
                          : "hover:bg-slate-50/80"
                      }
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={productCover(p)}
                            alt=""
                            loading="lazy"
                            className="h-10 w-10 shrink-0 rounded-lg object-cover bg-slate-100"
                          />
                          <span className="font-medium text-slate-900">{p.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">
                        {p.sku || "—"}
                      </td>
                      <td
                        className={`px-4 py-3 tabular-nums font-semibold ${
                          warn ? "text-red-700" : "text-slate-900"
                        }`}
                      >
                        {p.stock}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-slate-600">
                        {p.lowStockThreshold}
                      </td>
                      <td className="px-4 py-3">
                        <LowStockBadge product={p} />
                      </td>
                      <td className="px-4 py-3">
                        <InventoryActions
                          product={p}
                          onHistory={openHistory}
                          onAdjust={setAdjusting}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {adjusting && (
        <AdjustModal
          product={adjusting}
          onClose={() => setAdjusting(null)}
          onSaved={(updated) => {
            setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
            setAdjusting(null);
          }}
        />
      )}
    </>
  );
}
