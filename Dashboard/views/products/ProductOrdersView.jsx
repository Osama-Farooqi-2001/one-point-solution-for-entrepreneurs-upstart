import React, { useEffect, useMemo, useState } from "react";
import PageHeader from "../../components/common/PageHeader";
import TablePagination from "../../components/common/TablePagination";
import AppIcon from "../../../src/components/ui/AppIcon";
import { LoadingInline } from "../../../Constants/LoadingScreen";
import { useToast } from "../../../src/components/ui/ToastProvider";
import { VIEW_KEYS } from "../../constants/views";
import {
  canFulfillByPayment,
  fetchOrdersForPaymentReview,
  fetchProviderOrders,
  isAwaitingPaymentReview,
  markOutForDelivery,
  normalizePaymentMethod,
  orderStatusLabel,
  paymentStatusLabel,
} from "../../../src/api/ordersApi";
import { isAdminRole } from "../../constants/roles";

const PAGE_SIZE = 15;

const STATUS_TONE = {
  pending: "slate",
  pendingpayment: "amber",
  processing: "amber",
  proofuploaded: "blue",
  pendingapproval: "blue",
  approved: "green",
  paid: "green",
  outfordelivery: "blue",
  completed: "green",
  delivered: "green",
  rejected: "red",
  cancelled: "red",
  canceled: "red",
};

const PAYMENT_TONE = {
  paid: "green",
  approved: "green",
  pending: "slate",
  pendingpayment: "amber",
  pendingproof: "amber",
  proofuploaded: "blue",
  pendingapproval: "blue",
  pendingreview: "blue",
  pendingverification: "blue",
  checkoutstarted: "blue",
  rejected: "red",
  refunded: "slate",
};

const STATUS_FILTERS = [
  { value: "", label: "All orders" },
  { value: "needs-review", label: "Pending payment approval" },
  { value: "pending", label: "Pending" },
  { value: "processing", label: "Processing" },
  { value: "outfordelivery", label: "Out for delivery" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

function statusKey(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
}

function Chip({ children, tone = "slate" }) {
  return (
    <span className={`tone-chip tone-chip--${tone}`}>{children}</span>
  );
}

function statusTone(value) {
  return STATUS_TONE[statusKey(value)] || "slate";
}

function paymentTone(value) {
  return PAYMENT_TONE[statusKey(value)] || "slate";
}

function formatMoney(currency, total) {
  return `${currency || "PKR"} ${Number(total || 0).toLocaleString("en-PK")}`;
}

function formatDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-PK", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function orderLabel(order) {
  return order.orderNumber || `#${order.id}`;
}

function itemSummary(order) {
  const items = order.items || [];
  if (!items.length) {
    return {
      title: order.listingTitle || "Marketplace order",
      qty: Number(order.quantity) || 1,
    };
  }
  const title = items.map((i) => i.name).filter(Boolean).join(", ") || order.listingTitle;
  const qty = items.reduce((sum, i) => sum + (Number(i.qty) || 1), 0);
  return { title: title || "Marketplace order", qty };
}

function canShipOrder(order) {
  return (
    order.status !== "cancelled" &&
    order.status !== "canceled" &&
    !order.isOutForDelivery &&
    !order.isReceived &&
    canFulfillByPayment(order.paymentStatus)
  );
}

function needsReview(order) {
  return (
    order.status !== "cancelled" &&
    order.status !== "canceled" &&
    isAwaitingPaymentReview(order.paymentStatus)
  );
}

function methodShort(method) {
  switch (normalizePaymentMethod(method)) {
    case "cod":
      return "COD";
    case "stripe":
      return "Card";
    case "ibft":
    default:
      return "Bank transfer";
  }
}

export default function ProductOrdersView({ navigateToView, auth }) {
  const { showToast } = useToast();
  const isAdmin = isAdminRole(auth?.role, auth?.isSuperAdmin);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [shippingId, setShippingId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [providerList, reviewList] = await Promise.all([
          fetchProviderOrders(),
          fetchOrdersForPaymentReview(),
        ]);
        if (cancelled) return;
        const byId = new Map();
        [...providerList, ...reviewList].forEach((o) => {
          if (o?.id != null) byId.set(String(o.id), o);
        });
        const merged = Array.from(byId.values()).sort((a, b) => {
          const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          return tb - ta;
        });
        setOrders(merged);
      } catch {
        if (!cancelled) {
          setOrders([]);
          showToast("Unable to load orders.", { tone: "error" });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setPage(1);
  }, [filter, search]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (filter === "needs-review" && !needsReview(o)) return false;
      if (filter && filter !== "needs-review" && statusKey(o.status) !== filter) {
        return false;
      }
      if (!q) return true;
      return (
        String(o.id).toLowerCase().includes(q) ||
        String(o.orderNumber || "")
          .toLowerCase()
          .includes(q) ||
        String(o.buyerUserId || "")
          .toLowerCase()
          .includes(q) ||
        String(o.vendorUserId || "")
          .toLowerCase()
          .includes(q) ||
        (o.buyerName || "").toLowerCase().includes(q) ||
        (o.buyerEmail || "").toLowerCase().includes(q) ||
        (o.providerName || "").toLowerCase().includes(q) ||
        (o.listingTitle || "").toLowerCase().includes(q) ||
        (o.items || []).some((i) => (i.name || "").toLowerCase().includes(q))
      );
    });
  }, [orders, filter, search]);

  const reviewCount = useMemo(() => orders.filter(needsReview).length, [orders]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageOrders = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  const handleShip = async (orderId) => {
    setShippingId(orderId);
    try {
      const updated = await markOutForDelivery(orderId);
      setOrders((prev) =>
        prev.map((o) => (String(o.id) === String(orderId) ? { ...o, ...updated } : o))
      );
      showToast("Marked out for delivery. Buyer notified.");
    } catch (err) {
      showToast(err.message || "Unable to mark out for delivery.", { tone: "error" });
    } finally {
      setShippingId(null);
    }
  };

  return (
    <>
      <PageHeader
        title={isAdmin ? "Marketplace Orders" : "Product Orders"}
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
              Marketplace orders will show up here once buyers place them.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {reviewCount > 0 ? (
            <button
              type="button"
              onClick={() => setFilter("needs-review")}
              className="tone-banner-amber flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm transition"
            >
              <span>
                <span className="font-semibold">
                  {reviewCount} order{reviewCount === 1 ? "" : "s"} awaiting payment approval
                </span>
                <span className="opacity-80"> — open the order to decide</span>
              </span>
              <AppIcon name="chevron-right" size="sm" className="shrink-0 opacity-80" />
            </button>
          ) : null}

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-col gap-3 border-b border-slate-100 bg-[linear-gradient(90deg,#f8fbff_0%,#ffffff_55%)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {isAdmin ? "All marketplace orders" : "Your sales"}
                </p>
                <p className="text-xs text-slate-500">
                  {filtered.length} shown
                  {filter || search.trim() ? ` · filtered from ${orders.length}` : ""}
                </p>
              </div>
              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                <div className="relative min-w-0 flex-1 sm:w-64">
                  <AppIcon
                    name="search"
                    size="sm"
                    className="pointer-events-none absolute left-3 top-1/2 !h-3.5 !w-3.5 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={
                      isAdmin
                        ? "Order ID, buyer, seller, item…"
                        : "Order #, buyer, product…"
                    }
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#0a66c2] focus:outline-none focus:ring-1 focus:ring-[#0a66c2]"
                  />
                </div>
                <select
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-[#0a66c2] focus:outline-none focus:ring-1 focus:ring-[#0a66c2]"
                >
                  {STATUS_FILTERS.map((o) => (
                    <option key={o.value || "all"} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/90 text-[11px] uppercase tracking-[0.08em] text-slate-500">
                    <th className="px-4 py-3.5 font-semibold sm:px-5">Order</th>
                    <th className="px-4 py-3.5 font-semibold">Buyer</th>
                    {isAdmin ? (
                      <th className="px-4 py-3.5 font-semibold">Seller</th>
                    ) : null}
                    <th className="px-4 py-3.5 font-semibold">
                      {isAdmin ? "Item Name" : "Items"}
                    </th>
                    <th className="px-4 py-3.5 font-semibold">Total</th>
                    <th className="px-4 py-3.5 font-semibold">Status</th>
                    <th className="px-4 py-3.5 font-semibold">Payment</th>
                    {!isAdmin ? <th className="px-4 py-3.5 font-semibold sm:px-5" /> : null}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pageOrders.map((order) => {
                    const items = itemSummary(order);
                    const review = needsReview(order);
                    const ship = canShipOrder(order);
                    const buyerName = order.buyerName || "—";
                    const sellerName = order.providerName || "—";

                    if (isAdmin) {
                      return (
                        <tr key={order.id} className="transition hover:bg-[#f5f9fd]">
                          <td className="px-4 py-3.5 align-middle sm:px-5">
                            <button
                              type="button"
                              onClick={() =>
                                navigateToView?.(VIEW_KEYS.ORDER_DETAILS, {
                                  orderId: order.id,
                                })
                              }
                              className="font-mono text-xs font-bold text-[#0a66c2] underline-offset-2 hover:underline"
                            >
                              {order.orderNumber || `ORD-${order.id}`}
                            </button>
                          </td>
                          <td className="max-w-[200px] px-4 py-3.5 align-middle">
                            <p
                              className="truncate text-sm font-medium text-slate-800"
                              title={buyerName === "—" ? undefined : buyerName}
                            >
                              {buyerName}
                            </p>
                          </td>
                          <td className="max-w-[200px] px-4 py-3.5 align-middle">
                            <p
                              className="truncate text-sm font-medium text-slate-800"
                              title={sellerName === "—" ? undefined : sellerName}
                            >
                              {sellerName}
                            </p>
                          </td>
                          <td className="max-w-[240px] px-4 py-3.5 align-middle">
                            <p className="truncate text-slate-900" title={items.title}>
                              {items.title}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 align-middle">
                            <p className="whitespace-nowrap tabular-nums font-semibold text-slate-900">
                              {formatMoney(order.currency, order.total)}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 align-middle">
                            <Chip tone={statusTone(order.status)}>
                              {orderStatusLabel(order.status)}
                            </Chip>
                          </td>
                          <td className="px-4 py-3.5 align-middle">
                            <Chip tone={review ? "blue" : paymentTone(order.paymentStatus)}>
                              {review
                                ? "Needs approval"
                                : paymentStatusLabel(order.paymentStatus)}
                            </Chip>
                          </td>
                        </tr>
                      );
                    }

                    return (
                      <tr key={order.id} className="group transition hover:bg-[#f5f9fd]">
                        <td className="px-4 py-4 align-middle sm:px-5">
                          <p className="font-mono text-xs font-bold text-[#0a66c2]">
                            {orderLabel(order)}
                          </p>
                          <p className="mt-1 text-[11px] text-slate-500">
                            {formatDate(order.createdAt)}
                          </p>
                          <p className="mt-1 text-[11px] font-medium text-slate-500">
                            {methodShort(order.paymentMethod)}
                          </p>
                        </td>
                        <td className="max-w-[160px] px-4 py-4 align-middle">
                          <p
                            className="truncate font-semibold text-slate-900"
                            title={order.buyerName || ""}
                          >
                            {order.buyerName || "—"}
                          </p>
                          {order.buyerEmail ? (
                            <p
                              className="mt-0.5 truncate text-[11px] text-slate-500"
                              title={order.buyerEmail}
                            >
                              {order.buyerEmail}
                            </p>
                          ) : null}
                        </td>
                        <td className="max-w-[220px] px-4 py-4 align-middle">
                          <p className="truncate font-medium text-slate-900" title={items.title}>
                            {items.title}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {items.qty} item{items.qty === 1 ? "" : "s"}
                          </p>
                        </td>
                        <td className="px-4 py-4 align-middle">
                          <p className="whitespace-nowrap font-bold tabular-nums text-slate-900">
                            {formatMoney(order.currency, order.total)}
                          </p>
                        </td>
                        <td className="px-4 py-4 align-middle">
                          <Chip tone={statusTone(order.status)}>
                            {orderStatusLabel(order.status)}
                          </Chip>
                        </td>
                        <td className="px-4 py-4 align-middle">
                          <Chip tone={review ? "blue" : paymentTone(order.paymentStatus)}>
                            {review
                              ? "Needs approval"
                              : paymentStatusLabel(order.paymentStatus)}
                          </Chip>
                        </td>
                        <td className="px-4 py-4 text-right align-middle sm:px-5">
                          <div className="inline-flex flex-nowrap items-center justify-end gap-2">
                            {ship ? (
                              <button
                                type="button"
                                disabled={shippingId === order.id}
                                onClick={() => handleShip(order.id)}
                                className="inline-flex h-9 items-center rounded-full bg-[#0a66c2] px-3.5 text-xs font-semibold text-white transition hover:bg-[#004182] disabled:opacity-50"
                              >
                                {shippingId === order.id ? "Saving…" : "Ship"}
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() =>
                                navigateToView?.(VIEW_KEYS.ORDER_DETAILS, {
                                  orderId: order.id,
                                })
                              }
                              className={`inline-flex h-9 items-center gap-1 rounded-full px-3.5 text-xs font-semibold transition ${
                                review
                                  ? "bg-amber-600 text-white hover:bg-amber-700"
                                  : "bg-slate-900 text-white hover:bg-[#004182] group-hover:bg-[#0a66c2]"
                              }`}
                            >
                              {review ? "Review" : "Details"}
                              <AppIcon
                                name="chevron-right"
                                size="sm"
                                className="!h-3.5 !w-3.5 opacity-80"
                              />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {filtered.length === 0 ? (
              <div className="px-6 py-14 text-center text-sm text-slate-500">
                No orders match your filters.
              </div>
            ) : (
              <TablePagination
                page={page}
                totalPages={totalPages}
                totalItems={filtered.length}
                pageSize={PAGE_SIZE}
                onPageChange={setPage}
                itemLabel="orders"
              />
            )}
          </div>
        </div>
      )}
    </>
  );
}
