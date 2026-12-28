import React, { useCallback, useEffect, useState } from "react";
import PageHeader from "../../components/common/PageHeader";
import CancelOrderModal from "../../components/orders/CancelOrderModal";
import BankTransferProofPanel from "../../components/orders/BankTransferProofPanel";
import ModalShell from "../../components/products/ModalShell";
import ConfirmDialog from "../../../src/components/ui/ConfirmDialog";
import AppIcon from "../../../src/components/ui/AppIcon";
import { LoadingInline } from "../../../Constants/LoadingScreen";
import {
  cancelOrder,
  canFulfillByPayment,
  downloadInvoice,
  fetchOrderById,
  isAwaitingPaymentReview,
  isPaidPaymentStatus,
  markOrderReceived,
  markOutForDelivery,
  normalizePaymentMethod,
  normalizePaymentStatusKey,
  orderStatusLabel,
  paymentMethodLabel,
  paymentStatusLabel,
  syncStripePayment,
  redirectToStripeCheckout,
  takeNextStripeCheckoutOrderId,
  uploadPaymentProof,
  verifyPayment,
} from "../../../src/api/ordersApi";
import { useToast } from "../../../src/components/ui/ToastProvider";
import { VIEW_KEYS } from "../../constants/views";
import { isAdminRole } from "../../constants/roles";

const key = (v) => String(v || "").toLowerCase().replace(/\s+/g, "_");

const GREEN = "bg-emerald-50 text-emerald-800 ring-emerald-200/80";
const AMBER = "bg-amber-50 text-amber-900 ring-amber-200/80";
const RED = "bg-red-50 text-red-700 ring-red-200/80";
const SLATE = "bg-slate-100 text-slate-700 ring-slate-200/80";
const BLUE = "bg-[#e8f1fb] text-[#0a66c2] ring-[#c9daf0]";

const STATUS_CLASS = {
  pending: SLATE,
  pending_payment: AMBER,
  processing: BLUE,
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
  pendingcollection: GREEN,
  pending: SLATE,
  pending_payment: AMBER,
  proof_uploaded: BLUE,
  pendingverification: BLUE,
  checkoutstarted: BLUE,
  rejected: RED,
  failed: RED,
  declined: RED,
};

const money = (n, currency = "PKR") =>
  `${currency} ${Number(n || 0).toLocaleString("en-PK")}`;

function Chip({ children, className = "" }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${className}`}
    >
      {children}
    </span>
  );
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

/** Drop the one-time Stripe return flag so a page refresh does not repeat its messages. */
function clearPaymentReturnFlag() {
  const url = new URL(window.location.href);
  url.searchParams.delete("payment");
  window.history.replaceState(window.history.state, "", url);
}

export default function OrderDetailsView({ viewParams, navigateToView, auth }) {
  const orderId = viewParams?.orderId;
  const { showToast } = useToast();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [approveOpen, setApproveOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [outForDeliveryOpen, setOutForDeliveryOpen] = useState(false);
  const [receivedOpen, setReceivedOpen] = useState(false);
  const [fulfillmentBusy, setFulfillmentBusy] = useState(false);
  const [rejectError, setRejectError] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [payingCard, setPayingCard] = useState(false);
  const [downloadingInvoice, setDownloadingInvoice] = useState(false);

  const currentUserId = String(
    auth?.userId || localStorage.getItem("userId") || ""
  ).trim();
  const isAdmin = isAdminRole(auth?.role, auth?.isSuperAdmin);

  /** Announce a confirmed card payment, then open Stripe for the next queued order, if any. */
  const finishStripePayment = useCallback(async () => {
    showToast("Card payment confirmed.");
    const nextId = takeNextStripeCheckoutOrderId();
    if (!nextId) return;
    showToast("Opening Stripe for the next order…");
    try {
      await redirectToStripeCheckout(nextId);
    } catch (nextErr) {
      showToast(
        nextErr?.message ||
          "Next card payment could not be started. Open that order to retry.",
        { tone: "warning" }
      );
    }
  }, [showToast]);

  useEffect(() => {
    if (!orderId) {
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        let o = await fetchOrderById(orderId);
        const stripeReturn = String(viewParams?.payment || "").toLowerCase();
        const returnedOk = stripeReturn === "success";
        const returnedCancelled = stripeReturn === "cancelled";
        const payKey = normalizePaymentStatusKey(o?.paymentStatus);
        const isStripeOrder = Boolean(o) && normalizePaymentMethod(o.paymentMethod) === "stripe";
        const wasPaid = isPaidPaymentStatus(o?.paymentStatus);
        const needsStripeSync =
          !returnedCancelled &&
          (returnedOk || payKey === "checkoutstarted" || payKey === "pending");

        if (isStripeOrder && returnedCancelled && !wasPaid && !cancelled) {
          showToast("Card payment was cancelled. This order is still unpaid.", { tone: "info" });
        }

        if (needsStripeSync && isStripeOrder && !wasPaid) {
          try {
            o = await syncStripePayment(orderId);
          } catch (confirmErr) {
            if (!cancelled && (returnedOk || payKey === "checkoutstarted")) {
              showToast(
                confirmErr?.message ||
                  "Card payment could not be confirmed yet. Use Sync Stripe payment below.",
                { tone: "warning" }
              );
            }
            o = (await fetchOrderById(orderId)) || o;
          }
        }
        if (cancelled) return;
        setOrder(o);
        if (stripeReturn) clearPaymentReturnFlag();
        // The backend may have recorded the payment before the buyer got back here.
        if (isStripeOrder && isPaidPaymentStatus(o?.paymentStatus) && (returnedOk || !wasPaid)) {
          setLoading(false);
          await finishStripePayment();
        }
      } catch {
        if (!cancelled) setOrder(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [orderId, viewParams?.payment, showToast, finishStripePayment]);

  useEffect(() => {
    if (!orderId || !order) return undefined;
    if (normalizePaymentMethod(order.paymentMethod) !== "stripe") return undefined;
    if (isPaidPaymentStatus(order.paymentStatus)) return undefined;
    const payKey = normalizePaymentStatusKey(order.paymentStatus);
    if (payKey !== "checkoutstarted" && payKey !== "pending") return undefined;

    let cancelled = false;
    let ticks = 0;
    const timer = setInterval(async () => {
      ticks += 1;
      if (ticks > 10 || cancelled) {
        clearInterval(timer);
        return;
      }
      try {
        const fresh = await syncStripePayment(orderId, { attempts: 1, delayMs: 0 });
        if (!cancelled && isPaidPaymentStatus(fresh?.paymentStatus)) {
          clearInterval(timer);
          setOrder(fresh);
          await finishStripePayment();
        } else if (!cancelled && fresh) {
          setOrder(fresh);
          if (
            ["failed", "declined"].includes(
              normalizePaymentStatusKey(fresh.paymentStatus)
            )
          ) {
            clearInterval(timer);
          }
        }
      } catch {
        // keep polling
      }
    }, 3000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [orderId, order?.paymentStatus, order?.paymentMethod, finishStripePayment]);

  const refresh = useCallback(async () => {
    const fresh = await fetchOrderById(orderId);
    if (fresh) setOrder(fresh);
    return fresh;
  }, [orderId]);

  const handleUpload = async (file, { transactionReference } = {}) => {
    setUploading(true);
    try {
      await uploadPaymentProof(orderId, file, { transactionReference });
      const fresh = await refresh();
      if (!fresh) {
        setOrder((prev) => (prev ? { ...prev, paymentStatus: "proof_uploaded" } : prev));
      }
      showToast("Payment proof uploaded. Awaiting verification.");
    } catch (err) {
      showToast(err.message || "Upload failed.", { tone: "error" });
    } finally {
      setUploading(false);
    }
  };

  const runVerify = async (approved, adminComment) => {
    setVerifying(true);
    try {
      const updated = await verifyPayment(orderId, { approved, adminComment });
      const fresh = await refresh();
      if (!fresh) {
        setOrder((prev) => ({
          ...(prev || {}),
          ...(updated?.id != null ? updated : {}),
          paymentStatus: approved ? "paid" : "rejected",
        }));
      }
      showToast(approved ? "Payment approved." : "Payment rejected.");
      setApproveOpen(false);
      setRejectOpen(false);
      setRejectReason("");
    } catch (err) {
      showToast(err.message || "Unable to verify payment.", { tone: "error" });
    } finally {
      setVerifying(false);
    }
  };

  const submitReject = (e) => {
    e.preventDefault();
    if (!rejectReason.trim()) {
      setRejectError("Please provide a reason for rejecting the payment.");
      return;
    }
    setRejectError("");
    runVerify(false, rejectReason);
  };

  const handleCancel = async ({ reason, notes }) => {
    setCancelling(true);
    try {
      const result = await cancelOrder(orderId, { reason, notes });
      setOrder((prev) => ({
        ...(prev || {}),
        ...result.order,
        status: "cancelled",
        cancellationReason: reason,
      }));
      setCancelOpen(false);
      showToast("Order cancelled.");
    } catch (err) {
      showToast(err.message || "Unable to cancel order.", { tone: "error" });
    } finally {
      setCancelling(false);
    }
  };

  const handleDownloadInvoice = async () => {
    setDownloadingInvoice(true);
    try {
      await downloadInvoice(orderId);
      showToast("Invoice downloaded.");
    } catch (err) {
      showToast(err?.message || "Unable to download invoice.", { tone: "error" });
    } finally {
      setDownloadingInvoice(false);
    }
  };

  const handlePayWithCard = async () => {
    setPayingCard(true);
    try {
      await redirectToStripeCheckout(orderId);
    } catch (err) {
      showToast(err.message || "Unable to start card payment.", { tone: "error" });
      setPayingCard(false);
    }
  };

  const handleSyncStripe = async () => {
    setPayingCard(true);
    try {
      const updated = await syncStripePayment(orderId);
      setOrder(updated);
      showToast("Card payment confirmed — order synced with Stripe.");
    } catch (err) {
      showToast(err.message || "Unable to sync Stripe payment.", { tone: "error" });
    } finally {
      setPayingCard(false);
    }
  };

  const handleOutForDelivery = async () => {
    setFulfillmentBusy(true);
    try {
      const updated = await markOutForDelivery(orderId);
      const fresh = await refresh();
      setOrder(fresh || updated);
      setOutForDeliveryOpen(false);
      showToast("Order marked out for delivery. Buyer notified.");
    } catch (err) {
      showToast(err.message || "Unable to mark out for delivery.", { tone: "error" });
    } finally {
      setFulfillmentBusy(false);
    }
  };

  const handleMarkReceived = async () => {
    setFulfillmentBusy(true);
    try {
      const updated = await markOrderReceived(orderId);
      const fresh = await refresh();
      setOrder(fresh || updated);
      setReceivedOpen(false);
      showToast("Order marked as received.");
    } catch (err) {
      showToast(err.message || "Unable to confirm order received.", { tone: "error" });
    } finally {
      setFulfillmentBusy(false);
    }
  };

  if (loading) {
    return (
      <>
        <PageHeader title="Order details" icon="package" />
        <LoadingInline label="Loading order…" />
      </>
    );
  }

  if (!order) {
    return (
      <>
        <PageHeader title="Order details" icon="package" subtitle="" />
        <button
          type="button"
          onClick={() => navigateToView?.(VIEW_KEYS.ORDERS)}
          className="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
        >
          Back to orders
        </button>
      </>
    );
  }

  const cancelled = key(order.status) === "cancelled" || key(order.status) === "canceled";
  const payKey = normalizePaymentStatusKey(order.paymentStatus);
  const method = normalizePaymentMethod(order.paymentMethod);
  const isPaid =
    isPaidPaymentStatus(order.paymentStatus) ||
    key(order.status) === "paid" ||
    key(order.status) === "processing";
  const awaitingReview = isAwaitingPaymentReview(order.paymentStatus);
  const isRejected = payKey === "rejected";
  const isStripeFailed = payKey === "failed" || payKey === "declined";
  const ownsOrderAsProvider =
    Boolean(currentUserId) &&
    String(order.vendorUserId || "").toLowerCase() === currentUserId.toLowerCase();
  const canVerify = isAdmin;
  const canFulfill = isAdmin || ownsOrderAsProvider;
  const isBuyerView = !canFulfill;
  const canCancel = !cancelled && !isPaidPaymentStatus(order.paymentStatus) && isBuyerView;
  const canUpload =
    method === "ibft" &&
    !cancelled &&
    !isPaidPaymentStatus(order.paymentStatus) &&
    !awaitingReview &&
    isBuyerView;
  const canPayCard =
    method === "stripe" &&
    !cancelled &&
    !isPaidPaymentStatus(order.paymentStatus) &&
    isBuyerView;
  const canSyncStripe =
    method === "stripe" &&
    !cancelled &&
    !isPaidPaymentStatus(order.paymentStatus) &&
    (payKey === "checkoutstarted" || payKey === "pending" || isStripeFailed);
  const showBankPanel = method === "ibft" && !cancelled;
  const canMarkOutForDelivery =
    canFulfill &&
    !cancelled &&
    !order.isOutForDelivery &&
    !order.isReceived &&
    canFulfillByPayment(order.paymentStatus);
  const canMarkReceived =
    isBuyerView && !cancelled && Boolean(order.isOutForDelivery) && !order.isReceived;

  const currency = order.currency || "PKR";
  const subtotal = Number(
    order.subtotal ||
      order.total - Number(order.taxAmount || 0) - Number(order.platformFeeAmount || 0)
  );
  const taxAmount = Number(order.taxAmount || 0);
  const platformFee = Number(order.platformFeeAmount || 0);
  const taxPct = Math.round(Number(order.taxRate || 0) * 100) || (taxAmount > 0 ? 15 : 0);
  const items = order.items || [];
  const orderLabel = order.orderNumber || `Order #${order.id}`;
  const productTitle =
    items.map((i) => i.name).filter(Boolean).join(", ") ||
    order.listingTitle ||
    "Marketplace order";
  const unitCount = items.reduce((sum, i) => sum + (Number(i.qty) || 1), 0) || 1;

  return (
    <>
      <button
        type="button"
        onClick={() => navigateToView?.(VIEW_KEYS.ORDERS)}
        className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-[#0a66c2] hover:underline"
      >
        <AppIcon name="chevron-left" size="sm" />
        My Orders
      </button>

      <PageHeader
        title={orderLabel}
        icon="package"
        subtitle=""
      />

      {(method === "cod" && !cancelled) ||
      (isRejected && isBuyerView) ||
      (isStripeFailed && isBuyerView) ||
      (awaitingReview && canVerify) ||
      (awaitingReview && !canVerify && method === "ibft") ||
      (isPaidPaymentStatus(order.paymentStatus) && canFulfill && !order.isOutForDelivery) ||
      (order.isOutForDelivery && !order.isReceived) ||
      order.isReceived ||
      order.cancellationReason ? (
        <div className="mb-5 space-y-2">
          {method === "cod" && !cancelled ? (
            <p className="rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
              <span className="font-semibold">Cash on Delivery.</span> Pay the courier when
              your order arrives.
            </p>
          ) : null}
          {isRejected && isBuyerView ? (
            <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
              <span className="font-semibold">Payment rejected.</span>{" "}
              {order.paymentRejectionReason || "Upload a corrected proof to continue."}
            </p>
          ) : null}
          {isStripeFailed && isBuyerView ? (
            <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
              <span className="font-semibold">
                Card payment {payKey === "declined" ? "declined" : "failed"}.
              </span>{" "}
              Retry from the summary.
            </p>
          ) : null}
          {awaitingReview && canVerify ? (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
              <span className="font-semibold">Pending approval.</span> Review the proof, then
              approve or reject.
            </p>
          ) : null}
          {awaitingReview && !canVerify && method === "ibft" ? (
            <p className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-900">
              Proof submitted — waiting for admin verification.
            </p>
          ) : null}
          {isPaidPaymentStatus(order.paymentStatus) &&
          canFulfill &&
          !order.isOutForDelivery ? (
            <p className="rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
              Payment received. Mark the order out for delivery when it ships.
            </p>
          ) : null}
          {order.isOutForDelivery && !order.isReceived ? (
            <p className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-900">
              <span className="font-semibold">Out for delivery</span>
              {order.outForDeliveryAt
                ? ` since ${formatDate(order.outForDeliveryAt)}.`
                : "."}{" "}
              {isBuyerView
                ? "Confirm once you receive the package."
                : "Waiting for the buyer to confirm receipt."}
            </p>
          ) : null}
          {order.isReceived ? (
            <p className="rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
              <span className="font-semibold">Order received</span>
              {order.receivedAt ? ` on ${formatDate(order.receivedAt)}.` : "."}
            </p>
          ) : null}
          {order.cancellationReason ? (
            <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
              <span className="font-semibold">Cancelled:</span> {order.cancellationReason}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 bg-[linear-gradient(90deg,#f8fbff_0%,#ffffff_55%)] px-5 py-4">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-semibold text-slate-900">{productTitle}</p>
              <p className="mt-1 text-xs text-slate-500">
                {unitCount} item{unitCount === 1 ? "" : "s"} in this order
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Chip className={STATUS_CLASS[key(order.status)] ?? SLATE}>
                {orderStatusLabel(order.status)}
              </Chip>
              <Chip className={PAYMENT_CLASS[payKey] ?? SLATE}>
                {paymentStatusLabel(order.paymentStatus)}
              </Chip>
            </div>
          </div>

          <div className="data-grid-head hidden grid-cols-[minmax(0,1fr)_4.5rem_6.5rem_7rem] gap-4 border-b border-slate-100 px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] md:grid">
            <span>Product</span>
            <span className="text-center">Qty</span>
            <span className="text-right">Price</span>
            <span className="text-right">Total</span>
          </div>

          <ul className="divide-y divide-slate-100">
            {items.length === 0 ? (
              <li className="grid gap-2 px-5 py-4 md:grid-cols-[minmax(0,1fr)_4.5rem_6.5rem_7rem] md:items-center md:gap-4">
                <p className="text-sm font-semibold text-slate-900">{productTitle}</p>
                <p className="text-sm tabular-nums text-slate-600 md:text-center">1</p>
                <p className="hidden text-sm tabular-nums text-slate-600 md:block md:text-right">
                  {money(order.total, currency)}
                </p>
                <p className="text-sm font-bold tabular-nums text-slate-900 md:text-right">
                  {money(order.total, currency)}
                </p>
              </li>
            ) : (
              items.map((item) => {
                const line = Number(item.unitPrice || 0) * Number(item.qty || 1);
                return (
                  <li
                    key={item.id ?? item.name}
                    className="data-grid-row grid gap-2 px-5 py-4 md:grid-cols-[minmax(0,1fr)_4.5rem_6.5rem_7rem] md:items-center md:gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900">{item.name}</p>
                      <p className="mt-0.5 text-xs text-slate-500 md:hidden">
                        {money(item.unitPrice, currency)} each
                      </p>
                    </div>
                    <p className="text-sm tabular-nums text-slate-600 md:text-center">
                      <span className="text-slate-400 md:hidden">Qty </span>
                      {item.qty}
                    </p>
                    <p className="hidden text-sm tabular-nums text-slate-600 md:block md:text-right">
                      {money(item.unitPrice, currency)}
                    </p>
                    <p className="text-sm font-bold tabular-nums text-slate-900 md:text-right">
                      {money(line, currency)}
                    </p>
                  </li>
                );
              })
            )}
          </ul>

          {order.shippingAddress ? (
            <div className="border-t border-slate-100 bg-slate-50/40 px-5 py-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
                Ship to
              </p>
              <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                {order.shippingAddress}
              </p>
            </div>
          ) : null}
        </section>

        <aside className="h-fit space-y-3 xl:sticky xl:top-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-900">Order summary</h3>
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between gap-3 text-slate-600">
                <dt>Subtotal</dt>
                <dd className="tabular-nums font-medium text-slate-900">
                  {money(subtotal, currency)}
                </dd>
              </div>
              {taxAmount > 0 ? (
                <div className="flex justify-between gap-3 text-slate-600">
                  <dt>Tax ({taxPct}%)</dt>
                  <dd className="tabular-nums font-medium text-slate-900">
                    {money(taxAmount, currency)}
                  </dd>
                </div>
              ) : null}
              {platformFee > 0 ? (
                <div className="flex justify-between gap-3 text-slate-600">
                  <dt>Platform fee</dt>
                  <dd className="tabular-nums font-medium text-slate-900">
                    {money(platformFee, currency)}
                  </dd>
                </div>
              ) : null}
              <div className="flex justify-between gap-3 border-t border-slate-200 pt-3">
                <dt className="font-semibold text-slate-900">Total</dt>
                <dd className="text-base font-bold tabular-nums text-slate-900">
                  {money(order.total, currency)}
                </dd>
              </div>
            </dl>

            {(order.outForDeliveryAt || order.receivedAt) && (
              <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-500">
                {order.outForDeliveryAt ? (
                  <p>
                    Out for delivery:{" "}
                    <span className="font-medium text-slate-700">
                      {formatDate(order.outForDeliveryAt)}
                    </span>
                  </p>
                ) : null}
                {order.receivedAt ? (
                  <p>
                    Received:{" "}
                    <span className="font-medium text-slate-700">
                      {formatDate(order.receivedAt)}
                    </span>
                  </p>
                ) : null}
              </div>
            )}

            <button
              type="button"
              disabled={downloadingInvoice}
              onClick={handleDownloadInvoice}
              className="mt-5 flex h-10 w-full items-center justify-center gap-1.5 rounded-full border border-[#0a66c2]/25 bg-[#e8f1fb] text-sm font-semibold text-[#0a66c2] transition hover:border-[#0a66c2] hover:bg-[#0a66c2] hover:text-white disabled:opacity-50"
            >
              <AppIcon name="file-text" size="sm" className="!h-3.5 !w-3.5" />
              {downloadingInvoice ? "Preparing…" : "Download invoice"}
            </button>

            {canMarkOutForDelivery ? (
              <button
                type="button"
                disabled={fulfillmentBusy}
                onClick={() => setOutForDeliveryOpen(true)}
                className="mt-2 flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-[#0a66c2] text-sm font-semibold text-white transition hover:bg-[#004182] disabled:opacity-50"
              >
                <AppIcon name="truck" size="sm" className="!h-3.5 !w-3.5" />
                Mark out for delivery
              </button>
            ) : null}

            {canMarkReceived ? (
              <button
                type="button"
                disabled={fulfillmentBusy}
                onClick={() => setReceivedOpen(true)}
                className="mt-2 flex h-10 w-full items-center justify-center gap-1.5 rounded-full bg-emerald-600 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
              >
                <AppIcon name="circle-check" size="sm" className="!h-3.5 !w-3.5" />
                Order received
              </button>
            ) : null}

            {canCancel ? (
              <button
                type="button"
                onClick={() => setCancelOpen(true)}
                className="mt-2 flex h-10 w-full items-center justify-center rounded-full border border-red-200 text-sm font-semibold text-red-700 transition hover:bg-red-50"
              >
                Cancel order
              </button>
            ) : null}
          </div>

          {canPayCard ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-sm font-semibold text-slate-900">Card payment</h3>
              {canSyncStripe ? (
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-3 text-xs text-amber-950">
                  <p className="font-semibold">Already paid in Stripe?</p>
                  <button
                    type="button"
                    disabled={payingCard}
                    onClick={handleSyncStripe}
                    className="mt-2 inline-flex h-8 items-center rounded-full bg-amber-700 px-3 text-[11px] font-semibold text-white hover:bg-amber-800 disabled:opacity-50"
                  >
                    {payingCard ? "Syncing…" : "Sync payment"}
                  </button>
                </div>
              ) : null}
              <button
                type="button"
                disabled={payingCard}
                onClick={handlePayWithCard}
                className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-full bg-[#0a66c2] text-sm font-semibold text-white transition hover:bg-[#004182] disabled:opacity-50"
              >
                <AppIcon name="credit-card" size="sm" />
                {payingCard ? "Opening…" : `Pay ${money(order.total, currency)}`}
              </button>
            </div>
          ) : null}
        </aside>
      </div>

      {showBankPanel ? (
        <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-3 text-sm font-semibold text-slate-900">Bank transfer</h3>
          <BankTransferProofPanel
            mode="manage"
            proof={order.proof}
            uploading={uploading}
            verifying={verifying}
            canUpload={canUpload}
            canVerify={Boolean(canVerify && order.proofUrl && (awaitingReview || !isPaid))}
            onUploadProof={handleUpload}
            onApprove={() => setApproveOpen(true)}
            onReject={() => setRejectOpen(true)}
          />
        </div>
      ) : null}

      <CancelOrderModal
        open={cancelOpen}
        orderId={order.id}
        onClose={() => setCancelOpen(false)}
        onConfirm={handleCancel}
        submitting={cancelling}
      />

      <ConfirmDialog
        open={approveOpen}
        title="Approve payment?"
        message="Confirm that the bank transfer has been received. Payment will be marked Paid and the order will move to Processing."
        confirmLabel="Approve payment"
        busy={verifying}
        onConfirm={() => runVerify(true, "")}
        onCancel={() => !verifying && setApproveOpen(false)}
      />

      <ConfirmDialog
        open={outForDeliveryOpen}
        title="Mark out for delivery?"
        message="The buyer will get an email and an in-app notification that this order is out for delivery."
        confirmLabel="Out for delivery"
        busy={fulfillmentBusy}
        onConfirm={handleOutForDelivery}
        onCancel={() => !fulfillmentBusy && setOutForDeliveryOpen(false)}
      />

      <ConfirmDialog
        open={receivedOpen}
        title="Confirm order received?"
        message="This records today's date as the received date and notifies the vendor."
        confirmLabel="Order received"
        busy={fulfillmentBusy}
        onConfirm={handleMarkReceived}
        onCancel={() => !fulfillmentBusy && setReceivedOpen(false)}
      />

      <ModalShell
        open={rejectOpen}
        title="Reject payment"
        subtitle="The buyer will be asked to upload a new proof."
        onClose={() => !verifying && setRejectOpen(false)}
      >
        <form onSubmit={submitReject} className="space-y-4" noValidate>
          <textarea
            rows={4}
            value={rejectReason}
            onChange={(e) => {
              setRejectReason(e.target.value);
              setRejectError("");
            }}
            placeholder="Reason for rejection"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0a66c2] focus:outline-none focus:ring-1 focus:ring-[#0a66c2]"
          />
          {rejectError ? <p className="text-sm text-red-600">{rejectError}</p> : null}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={verifying}
              onClick={() => setRejectOpen(false)}
              className="h-10 rounded-full border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={verifying}
              className="h-10 rounded-full bg-red-600 px-5 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50"
            >
              {verifying ? "Saving…" : "Reject payment"}
            </button>
          </div>
        </form>
      </ModalShell>
    </>
  );
}
