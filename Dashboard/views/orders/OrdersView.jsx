import React, { useEffect, useMemo, useState } from "react";
import PageHeader from "../../components/common/PageHeader";
import TablePagination from "../../components/common/TablePagination";
import AppIcon from "../../../src/components/ui/AppIcon";
import { LoadingInline } from "../../../Constants/LoadingScreen";
import {
  downloadInvoice,
  fetchOrders,
  fetchProviderOrders,
  markOrderReceived,
  orderStatusLabel,
  paymentStatusLabel,
} from "../../../src/api/ordersApi";
import { useToast } from "../../../src/components/ui/ToastProvider";
import { isAdminRole } from "../../constants/roles";
import { VIEW_KEYS } from "../../constants/views";

const GREEN = "bg-emerald-50 text-emerald-800 ring-emerald-200/80";
const AMBER = "bg-amber-50 text-amber-900 ring-amber-200/80";
const RED = "bg-red-50 text-red-700 ring-red-200/80";
const SLATE = "bg-slate-100 text-slate-700 ring-slate-200/80";
const BLUE = "bg-[#e8f1fb] text-[#0a66c2] ring-[#c9daf0]";

const STATUS_CLASS = {
  pending: SLATE,
  pending_payment: AMBER,
  processing: AMBER,
  proof_uploaded: BLUE,
  pending_approval: BLUE,
  approved: GREEN,
  paid: GREEN,
  outfordelivery: BLUE,
  out_for_delivery: BLUE,
  completed: GREEN,
  rejected: RED,
  cancelled: RED,
  canceled: RED,
};

const PAYMENT_CLASS = {
  paid: GREEN,
  approved: GREEN,
  pending: SLATE,
  pending_payment: AMBER,
  pending_proof: AMBER,
  proof_uploaded: BLUE,
  pending_approval: BLUE,
  pending_review: BLUE,
  checkoutstarted: BLUE,
  rejected: RED,
  refunded: SLATE,
  refund_pending: AMBER,
};

const PAGE_SIZE = 10;

const KIND_FILTERS = [
  { value: "", label: "All" },
  { value: "product", label: "Product" },
  { value: "service", label: "Service" },
];

const keyOf = (v) => String(v || "").toLowerCase().replace(/\s+/g, "_");

/** Product catalog lines carry a product id. Service packages and bookings do not. */
function orderKind(order) {
  const type = String(order.orderType || "").trim().toLowerCase();
  if (type === "marketplace" || type === "product") return "product";
  if (type === "mentorship" || type === "service") return "service";
  if (order.mentorBookingId) return "service";
  const role = String(order.providerRole || "").trim().toLowerCase();
  if (role === "mentor" || role === "marketing" || role === "courier") return "service";
  const hasProduct = (order.items || []).some((item) => Number(item.productId) > 0);
  return hasProduct ? "product" : "service";
}

function Chip({ children, className = "" }) {
  return (
    <span
      className={`inline-flex max-w-full items-center truncate rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${className}`}
    >
      {children}
    </span>
  );
}

function formatMoney(currency, total) {
  return `${currency || "PKR"} ${Number(total || 0).toLocaleString("en-PK")}`;
}

function orderTitle(order) {
  const names = (order.items || []).map((i) => i.name).filter(Boolean);
  if (names.length) return names.join(", ");
  return order.listingTitle || order.title || "Marketplace order";
}

/** ORD-202600004 — year from the order date, id padded to 5 digits. */
function formatOrderNumber(order) {
  const stored = String(order.orderNumber || "").trim();
  if (/^ORD-\d{9}$/i.test(stored)) return stored.toUpperCase();
  const created = order.createdAt ? new Date(order.createdAt) : null;
  const year =
    created && !Number.isNaN(created.getTime())
      ? created.getFullYear()
      : new Date().getFullYear();
  return `ORD-${year}${String(order.id ?? "").padStart(5, "0")}`;
}


export default function OrdersView({ navigateToView, auth }) {
  const { showToast } = useToast();
  const isAdmin = isAdminRole(auth?.role, auth?.isSuperAdmin);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState(null);
  const [receivingId, setReceivingId] = useState(null);
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("");
  const [page, setPage] = useState(1);

  const handleDownloadInvoice = async (orderId) => {
    setDownloadingId(orderId);
    try {
      await downloadInvoice(orderId);
      showToast("Invoice downloaded.");
    } catch (err) {
      showToast(err?.message || "Unable to download invoice.", { tone: "error" });
    } finally {
      setDownloadingId(null);
    }
  };

  const handleMarkReceived = async (orderId) => {
    setReceivingId(orderId);
    try {
      const updated = await markOrderReceived(orderId);
      setOrders((prev) =>
        prev.map((o) => (String(o.id) === String(orderId) ? { ...o, ...updated } : o))
      );
      showToast("Order marked as received.");
    } catch (err) {
      showToast(err?.message || "Unable to confirm order received.", { tone: "error" });
    } finally {
      setReceivingId(null);
    }
  };

  useEffect(() => {
    let cancelled = false;
    // Admins see the full marketplace order book; shoppers see their own purchases.
    const load = isAdmin ? fetchProviderOrders() : fetchOrders();
    load
      .then((list) => {
        if (!cancelled) setOrders(list);
      })
      .catch(() => {
        if (!cancelled) {
          setOrders([]);
          showToast("Unable to load orders.", { tone: "error" });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  useEffect(() => {
    setPage(1);
  }, [search, kind]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase().replace(/^#/, "");
    return orders.filter((order) => {
      if (kind && orderKind(order) !== kind) return false;
      if (!q) return true;
      const names = (order.items || []).map((item) => item.name).filter(Boolean);
      const number = formatOrderNumber(order);
      const blob = [
        order.id,
        `#${order.id}`,
        order.orderNumber,
        number,
        order.listingTitle,
        ...names,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return blob.includes(q);
    });
  }, [orders, search, kind]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageOrders = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  return (
    <>
      <PageHeader
        title={isAdmin ? "All Orders" : "My Orders"}
        icon="package"
        subtitle=""
      />

      {loading ? (
        <LoadingInline label="Loading orders…" />
      ) : orders.length === 0 ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="bg-[linear-gradient(135deg,#0a66c2_0%,#004182_100%)] px-6 py-8 text-white">
            <p className="text-lg font-semibold">No orders yet</p>
            <p className="mt-1 text-sm text-white/80">
              {isAdmin
                ? "Marketplace orders will appear here once buyers place them."
                : "Browse the marketplace to place your first Upstart order."}
            </p>
          </div>
          {!isAdmin ? (
            <div className="px-6 py-8 text-center">
              <button
                type="button"
                onClick={() => navigateToView?.(VIEW_KEYS.MARKETPLACE)}
                className="rounded-full bg-[#0a66c2] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#004182]"
              >
                Browse marketplace
              </button>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1">
              <AppIcon
                name="search"
                size="sm"
                className="pointer-events-none absolute left-3 top-1/2 !h-3.5 !w-3.5 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search order ID, item, or package"
                className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#0a66c2] focus:outline-none focus:ring-1 focus:ring-[#0a66c2]"
              />
            </div>
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value)}
              aria-label="Order type"
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-[#0a66c2] focus:outline-none focus:ring-1 focus:ring-[#0a66c2]"
            >
              {KIND_FILTERS.map((option) => (
                <option key={option.value || "all"} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-[linear-gradient(90deg,#f8fbff_0%,#ffffff_55%)] px-4 py-3 sm:px-5">
              <div>
                <p className="text-sm font-semibold text-slate-900">Order history</p>
                <p className="text-xs text-slate-500">
                  {filtered.length} order{filtered.length === 1 ? "" : "s"}
                  {kind || search.trim() ? ` · filtered from ${orders.length}` : " on Upstart"}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e8f1fb] px-3 py-1 text-[11px] font-semibold text-[#0a66c2]">
                <AppIcon name="file-text" size="sm" className="!h-3.5 !w-3.5" />
                Invoices ready to download
              </span>
            </div>

            {filtered.length === 0 ? (
              <div className="px-6 py-14 text-center text-sm text-slate-500">
                No orders match your search.
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-sm">
                    <thead>
                      <tr className="data-grid-head border-b border-slate-200 text-[11px] uppercase tracking-[0.08em]">
                        <th className="px-4 py-3.5 font-semibold sm:px-5">Order</th>
                        <th className="px-4 py-3.5 font-semibold">Items</th>
                        <th className="px-4 py-3.5 font-semibold">Total</th>
                        <th className="px-4 py-3.5 font-semibold">Status</th>
                        <th className="px-4 py-3.5 font-semibold">Payment</th>
                        <th className="px-4 py-3.5 font-semibold">Invoice</th>
                        {pageOrders.some((order) => order.isOutForDelivery && !order.isReceived) ? (
                          <th className="px-4 py-3.5 font-semibold sm:px-5" />
                        ) : null}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pageOrders.map((order) => {
                        const title = orderTitle(order);
                        const canReceive = order.isOutForDelivery && !order.isReceived;
                        return (
                          <tr key={order.id} className="data-grid-row">
                            <td className="px-4 py-4 align-middle sm:px-5">
                              <button
                                type="button"
                                onClick={() =>
                                  navigateToView?.(VIEW_KEYS.ORDER_DETAILS, {
                                    orderId: order.id,
                                  })
                                }
                                className="font-mono text-xs font-bold text-[#0a66c2] underline-offset-2 hover:underline"
                              >
                                {formatOrderNumber(order)}
                              </button>
                            </td>
                            <td className="max-w-[280px] px-4 py-4 align-middle">
                              <p className="truncate font-medium text-slate-900" title={title}>
                                {title}
                              </p>
                            </td>
                            <td className="px-4 py-4 align-middle">
                              <p className="whitespace-nowrap font-bold tabular-nums text-slate-900">
                                {formatMoney(order.currency, order.total)}
                              </p>
                            </td>
                            <td className="px-4 py-4 align-middle">
                              <Chip className={STATUS_CLASS[keyOf(order.status)] ?? SLATE}>
                                {orderStatusLabel(order.status)}
                              </Chip>
                            </td>
                            <td className="px-4 py-4 align-middle">
                              <Chip className={PAYMENT_CLASS[keyOf(order.paymentStatus)] ?? SLATE}>
                                {paymentStatusLabel(order.paymentStatus)}
                              </Chip>
                            </td>
                            <td className="px-4 py-4 align-middle">
                              <button
                                type="button"
                                disabled={downloadingId === order.id}
                                onClick={() => handleDownloadInvoice(order.id)}
                                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#0a66c2]/25 bg-[#e8f1fb] px-3 text-xs font-semibold text-[#0a66c2] transition hover:border-[#0a66c2] hover:bg-[#0a66c2] hover:text-white disabled:opacity-50"
                              >
                                <AppIcon name="file-text" size="sm" className="!h-3.5 !w-3.5" />
                                {downloadingId === order.id ? "Preparing…" : "Invoice"}
                              </button>
                            </td>
                            {pageOrders.some((row) => row.isOutForDelivery && !row.isReceived) ? (
                              <td className="px-4 py-4 text-right align-middle sm:px-5">
                                {canReceive ? (
                                  <button
                                    type="button"
                                    disabled={receivingId === order.id}
                                    onClick={() => handleMarkReceived(order.id)}
                                    className="inline-flex h-9 items-center rounded-full bg-emerald-600 px-3.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                                  >
                                    {receivingId === order.id ? "Saving…" : "Order received"}
                                  </button>
                                ) : null}
                              </td>
                            ) : null}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <TablePagination
                  page={page}
                  totalPages={totalPages}
                  totalItems={filtered.length}
                  pageSize={PAGE_SIZE}
                  onPageChange={setPage}
                  itemLabel="orders"
                />
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
