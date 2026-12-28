import API from "./api";
import { normalizeList } from "./apiUtils";
import { getApiErrorMessage } from "./authApi";
import { resolveMediaUrl } from "../utils/profileUtils";

/** Canonical payment methods used by checkout + order details. */
export function normalizePaymentMethod(raw) {
  const m = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
  if (["cod", "cashondelivery", "cash"].includes(m)) return "cod";
  if (["stripe", "card", "creditcard", "debitcard"].includes(m)) return "stripe";
  if (["ibft", "banktransfer", "bank", "transfer", "manualproof"].includes(m))
    return "ibft";
  return m || "ibft";
}

/** Normalize payment status keys for comparisons (PendingVerification → pendingverification). */
export function normalizePaymentStatusKey(raw) {
  return String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
}

export function isAwaitingPaymentReview(status) {
  const s = normalizePaymentStatusKey(status);
  return [
    "pendingverification",
    "proofuploaded",
    "pendingapproval",
    "pendingreview",
  ].includes(s);
}

export function isPaidPaymentStatus(status) {
  const s = normalizePaymentStatusKey(status);
  return s === "paid" || s === "approved";
}

/** Payment ready for fulfillment (paid card/IBFT or COD pending collection). */
export function canFulfillByPayment(status) {
  const s = normalizePaymentStatusKey(status);
  return (
    isPaidPaymentStatus(status) ||
    s === "pendingcollection" ||
    s === "cashondelivery"
  );
}

export function paymentMethodLabel(method) {
  switch (normalizePaymentMethod(method)) {
    case "cod":
      return "Cash on Delivery";
    case "stripe":
      return "Card (Debit / Credit)";
    case "ibft":
    default:
      return "Bank Transfer";
  }
}

/** API wire values expected by the backend CreateOrder validator. */
export function toApiPaymentMethod(method) {
  switch (normalizePaymentMethod(method)) {
    case "cod":
      return "COD";
    case "stripe":
      return "Stripe";
    case "ibft":
    default:
      return "IBFT";
  }
}

function positiveId(raw) {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function mapOrder(dto = {}) {
  const listingTitle = dto.listingTitle ?? dto.ListingTitle ?? "";
  const items = normalizeList(
    dto.items ?? dto.lineItems ?? dto.Items ?? dto.orderItems
  ).map((item) => ({
    id: item.id ?? item.Id ?? item.productId ?? item.listingId,
    productId: positiveId(item.productId ?? item.ProductId),
    packageId: positiveId(item.packageId ?? item.PackageId),
    name:
      item.productName ??
      item.ProductName ??
      item.name ??
      item.title ??
      item.listingTitle ??
      listingTitle ??
      "Item",
    qty: Number(item.qty ?? item.quantity ?? item.Quantity ?? 1),
    unitPrice: Number(
      item.unitPrice ?? item.UnitPrice ?? item.price ?? item.unit_price ?? 0
    ),
    image: resolveMediaUrl(item.imageUrl ?? item.image ?? item.ImageUrl),
  }));

  if (!items.length && listingTitle) {
    items.push({
      id: dto.listingId ?? dto.productId ?? dto.id,
      productId: positiveId(dto.productId ?? dto.ProductId),
      packageId: positiveId(dto.packageId ?? dto.PackageId),
      name: listingTitle,
      qty: Number(dto.quantity ?? dto.Quantity ?? 1),
      unitPrice: Number(
        dto.unitPrice ?? dto.UnitPrice ?? dto.priceSnapshot ?? dto.total ?? 0
      ),
      image: null,
    });
  }

  const status = String(dto.status ?? dto.Status ?? "pending").toLowerCase();
  const paymentStatus = String(
    dto.paymentStatus ?? dto.PaymentStatus ?? "pending"
  ).toLowerCase();

  const proofsRaw = normalizeList(
    dto.paymentProofs ?? dto.PaymentProofs ?? dto.proofs ?? []
  );
  const proofs = proofsRaw
    .map((p) => ({
      id: p.paymentProofId ?? p.PaymentProofId ?? p.id ?? p.Id,
      url: resolveMediaUrl(p.fileUrl ?? p.FileUrl ?? p.url ?? p.Url),
      fileName:
        p.originalFileName ?? p.OriginalFileName ?? p.fileName ?? "payment-proof",
      contentType: p.contentType ?? p.ContentType ?? "",
      status: p.status ?? p.Status ?? "",
      uploadedAt: p.uploadedDate ?? p.UploadedDate ?? null,
      reviewedAt: p.reviewedDate ?? p.ReviewedDate ?? null,
      adminComment: p.adminComment ?? p.AdminComment ?? "",
      reviewedByUserId: p.reviewedByUserId ?? p.ReviewedByUserId ?? "",
      transactionReference:
        p.transactionReference ?? p.TransactionReference ?? "",
    }))
    .sort((a, b) => {
      const ta = a.uploadedAt ? new Date(a.uploadedAt).getTime() : 0;
      const tb = b.uploadedAt ? new Date(b.uploadedAt).getTime() : 0;
      return tb - ta;
    });
  const latestProof = proofs[0] || null;
  const proofUrl =
    resolveMediaUrl(
      dto.ibftProofUrl ?? dto.proofUrl ?? dto.PaymentProofUrl
    ) || latestProof?.url || null;

  return {
    id: dto.id ?? dto.orderId ?? dto.OrderId,
    orderNumber:
      dto.orderNumber ?? dto.OrderNumber ?? dto.orderNo ?? dto.OrderNo ?? null,
    orderType: dto.orderType ?? dto.OrderType ?? "",
    providerRole: dto.providerRole ?? dto.ProviderRole ?? "",
    mentorBookingId: dto.mentorBookingId ?? dto.MentorBookingId ?? null,
    priceUnit: dto.priceUnit ?? dto.PriceUnit ?? "",
    status,
    paymentStatus,
    paymentMethod: normalizePaymentMethod(
      dto.paymentMethod ?? dto.PaymentMethod ?? "ibft"
    ),
    createdAt: dto.createdAt ?? dto.CreatedAt ?? dto.createdDate ?? dto.CreatedDate,
    listingTitle: listingTitle || items[0]?.name || "",
    total: Number(
      dto.total ??
        dto.Total ??
        dto.amount ??
        dto.totalAmount ??
        dto.TotalAmount ??
        items.reduce((s, i) => s + i.unitPrice * i.qty, 0)
    ),
    subtotal: Number(
      dto.subtotalAmount ??
        dto.SubtotalAmount ??
        dto.subtotal ??
        dto.Subtotal ??
        0
    ),
    taxRate: Number(dto.taxRate ?? dto.TaxRate ?? 0),
    taxAmount: Number(dto.taxAmount ?? dto.TaxAmount ?? 0),
    platformFeeAmount: Number(
      dto.platformFeeAmount ?? dto.PlatformFeeAmount ?? 0
    ),
    currency: dto.currency ?? dto.Currency ?? "PKR",
    invoiceUrl: resolveMediaUrl(dto.invoiceUrl ?? dto.InvoiceUrl) || null,
    proofUrl,
    proofs,
    proof: latestProof
      ? {
          ...latestProof,
          url: proofUrl || latestProof.url,
          transactionReference:
            latestProof.transactionReference ||
            dto.transactionReference ||
            dto.TransactionReference ||
            "",
          status: latestProof.status || paymentStatus,
        }
      : proofUrl
        ? {
            url: proofUrl,
            fileName: "payment-proof",
            contentType: "",
            status: paymentStatus,
            transactionReference:
              dto.transactionReference ?? dto.TransactionReference ?? "",
          }
        : null,
    cancellationReason: dto.cancellationReason ?? dto.CancellationReason ?? null,
    shippingAddress: dto.shippingAddress ?? dto.ShippingAddress ?? "",
    notes: dto.notes ?? dto.Notes ?? "",
    buyerName: dto.buyerName ?? dto.BuyerName ?? dto.customerName ?? "",
    buyerEmail: dto.buyerEmail ?? dto.BuyerEmail ?? "",
    buyerUserId: dto.buyerUserId ?? dto.BuyerUserId ?? "",
    providerName: dto.providerName ?? dto.ProviderName ?? dto.vendorName ?? "",
    vendorUserId:
      dto.vendorUserId ?? dto.providerUserId ?? dto.ProviderUserId ?? "",
    paymentVerifiedAt:
      dto.paymentVerifiedAt ?? dto.PaymentVerifiedAt ?? null,
    paymentRejectionReason:
      dto.paymentRejectionReason ??
      dto.PaymentRejectionReason ??
      latestProof?.adminComment ??
      null,
    stripePaymentIntentId:
      dto.stripePaymentIntentId ?? dto.StripePaymentIntentId ?? null,
    stripeCheckoutSessionId:
      dto.stripeCheckoutSessionId ?? dto.StripeCheckoutSessionId ?? null,
    fulfillmentStatus: dto.fulfillmentStatus ?? dto.FulfillmentStatus ?? "",
    isOutForDelivery: Boolean(
      dto.isOutForDelivery ?? dto.IsOutForDelivery ?? false
    ),
    outForDeliveryAt:
      dto.outForDeliveryAt ?? dto.OutForDeliveryAt ?? null,
    outForDeliveryByUserId:
      dto.outForDeliveryByUserId ?? dto.OutForDeliveryByUserId ?? null,
    isReceived: Boolean(dto.isReceived ?? dto.IsReceived ?? false),
    receivedAt: dto.receivedAt ?? dto.ReceivedAt ?? null,
    receivedByUserId: dto.receivedByUserId ?? dto.ReceivedByUserId ?? null,
    transactionReference:
      latestProof?.transactionReference ||
      dto.transactionReference ||
      dto.TransactionReference ||
      "",
    items,
  };
}

/** Normalize display labels for order/payment status chips. */
export function orderStatusLabel(status) {
  const s = String(status || "").toLowerCase().replace(/\s+/g, "_");
  const map = {
    draft: "Draft",
    pending: "Pending",
    pending_payment: "Pending Payment",
    processing: "Processing",
    proof_uploaded: "Proof Uploaded",
    pending_approval: "Pending Approval",
    approved: "Approved",
    paid: "Paid",
    outfordelivery: "Out for Delivery",
    out_for_delivery: "Out for Delivery",
    completed: "Completed",
    rejected: "Rejected",
    cancelled: "Cancelled",
    canceled: "Cancelled",
  };
  return map[s] || status || "Pending";
}

export function paymentStatusLabel(status) {
  const s = normalizePaymentStatusKey(status);
  const map = {
    pending: "Pending",
    pendingproof: "Awaiting Proof",
    proofuploaded: "Proof Uploaded",
    pendingapproval: "Pending Payment Approval",
    pendingreview: "Pending Payment Approval",
    pendingverification: "Pending Verification",
    checkoutstarted: "Card Payment Pending",
    cashondelivery: "Pending Collection",
    pendingcollection: "Pending Collection",
    approved: "Payment Approved",
    paid: "Paid",
    rejected: "Rejected",
    failed: "Failed",
    declined: "Declined",
    refunded: "Refunded",
    refundpending: "Refund Pending",
  };
  return map[s] || String(status || "Pending").replace(/_/g, " ");
}

export async function fetchOrders() {
  const attempts = [() => API.get("/orders/me"), () => API.get("/orders")];
  for (const attempt of attempts) {
    try {
      const response = await attempt();
      return normalizeList(
        response.data?.orders ?? response.data?.items ?? response.data
      ).map(mapOrder);
    } catch (err) {
      if (err?.response?.status === 404 || err?.response?.status === 405) continue;
      if (err?.response?.status === 401 || err?.response?.status === 403) return [];
    }
  }
  return [];
}

/** Vendor/provider sold orders (not the caller's purchases). */
export async function fetchProviderOrders() {
  try {
    const response = await API.get("/orders/provider");
    return normalizeList(
      response.data?.orders ?? response.data?.items ?? response.data
    ).map(mapOrder);
  } catch (err) {
    if (err?.response?.status === 401 || err?.response?.status === 403) return [];
    throw Object.assign(
      new Error(getApiErrorMessage(err, "Unable to load provider orders.")),
      { status: err?.response?.status, response: err?.response }
    );
  }
}

/** IBFT proofs awaiting vendor/admin decision. */
export async function fetchOrdersForPaymentReview() {
  try {
    const response = await API.get("/orders/review");
    return normalizeList(
      response.data?.orders ?? response.data?.items ?? response.data
    ).map(mapOrder);
  } catch (err) {
    if (err?.response?.status === 401 || err?.response?.status === 403) return [];
    return [];
  }
}

export async function fetchOrderById(orderId) {
  try {
    const response = await API.get(`/orders/${encodeURIComponent(orderId)}`);
    return mapOrder(response.data?.order ?? response.data);
  } catch {
    return null;
  }
}

export async function createOrder(payload) {
  try {
    const providerUserId = String(
      payload.providerUserId || payload.vendorUserId || payload.vendorId || ""
    ).trim();
    const body = {
      providerRole: payload.providerRole || "vendor",
      listingId: Number(payload.listingId ?? payload.productId) || 0,
      listingTitle: payload.listingTitle || payload.name || "Item",
      listingDescription: payload.listingDescription || payload.listingTitle || null,
      unitPrice: Number(payload.unitPrice) || 0,
      priceUnit: payload.priceUnit || "item",
      quantity: Number(payload.quantity) || 1,
      paymentMethod: toApiPaymentMethod(payload.paymentMethod || "ibft"),
      orderType: payload.orderType || "marketplace",
      shippingAddress: payload.shippingAddress || null,
      notes: payload.notes || null,
      productId: payload.productId != null ? Number(payload.productId) : null,
    };
    // Only send when known — null triggers ASP.NET "ProviderUserId is required".
    // When productId is set, the API resolves the vendor from the product.
    if (providerUserId) {
      body.providerUserId = providerUserId;
    }
    const response = await API.post("/orders", body);
    return mapOrder(response.data?.order ?? response.data ?? body);
  } catch (err) {
    throw Object.assign(
      new Error(getApiErrorMessage(err, "Unable to create order.")),
      { status: err?.response?.status, response: err?.response }
    );
  }
}

/**
 * Download the branded invoice PDF (regenerated server-side on each request).
 */
export async function downloadInvoice(orderId) {
  try {
    const response = await API.get(`/orders/${encodeURIComponent(orderId)}/invoice`, {
      responseType: "blob",
    });
    const disposition = response.headers?.["content-disposition"] || "";
    const match = /filename\*?=(?:UTF-8''|")?([^\";]+)/i.exec(disposition);
    const fileName = match
      ? decodeURIComponent(match[1].replace(/"/g, ""))
      : `Upstart-Invoice-${orderId}.pdf`;
    const blob = new Blob([response.data], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return true;
  } catch (err) {
    throw Object.assign(
      new Error(getApiErrorMessage(err, "Unable to download invoice.")),
      { status: err?.response?.status, response: err?.response }
    );
  }
}

const STRIPE_CHECKOUT_QUEUE_KEY = "upstart:stripeCheckoutQueue";

/** Queue remaining marketplace order ids so multi-item cart can pay each via Stripe. */
export function queueStripeCheckoutOrders(orderIds = []) {
  const ids = (Array.isArray(orderIds) ? orderIds : [])
    .map((id) => String(id ?? "").trim())
    .filter(Boolean);
  try {
    if (ids.length) sessionStorage.setItem(STRIPE_CHECKOUT_QUEUE_KEY, JSON.stringify(ids));
    else sessionStorage.removeItem(STRIPE_CHECKOUT_QUEUE_KEY);
  } catch {
    // ignore storage failures
  }
}

/** Pop the next queued order id after a successful Stripe return. */
export function takeNextStripeCheckoutOrderId() {
  try {
    const raw = sessionStorage.getItem(STRIPE_CHECKOUT_QUEUE_KEY);
    if (!raw) return null;
    const ids = JSON.parse(raw);
    if (!Array.isArray(ids) || !ids.length) {
      sessionStorage.removeItem(STRIPE_CHECKOUT_QUEUE_KEY);
      return null;
    }
    const [next, ...rest] = ids.map((id) => String(id).trim()).filter(Boolean);
    if (rest.length) sessionStorage.setItem(STRIPE_CHECKOUT_QUEUE_KEY, JSON.stringify(rest));
    else sessionStorage.removeItem(STRIPE_CHECKOUT_QUEUE_KEY);
    return next || null;
  } catch {
    return null;
  }
}

export async function startStripeCheckout(orderId, { successUrl, cancelUrl } = {}) {
  try {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    // Return to the order itself; its page confirms the payment and opens the next queued one.
    const defaultSuccess =
      successUrl ||
      `${origin}/dashboard?view=order-details&payment=success&orderId=${encodeURIComponent(orderId)}`;
    const defaultCancel =
      cancelUrl ||
      `${origin}/dashboard?view=order-details&payment=cancelled&orderId=${encodeURIComponent(orderId)}`;
    const response = await API.post(
      `/orders/${encodeURIComponent(orderId)}/stripe-checkout`,
      {
        successUrl: defaultSuccess,
        cancelUrl: defaultCancel,
      }
    );
    return response.data ?? {};
  } catch (err) {
    throw Object.assign(
      new Error(getApiErrorMessage(err, "Unable to start card payment.")),
      { status: err?.response?.status, response: err?.response }
    );
  }
}

/**
 * Create a Stripe Checkout Session and redirect the browser to Stripe’s hosted payment page.
 * Used by marketplace checkout and order details.
 */
export async function redirectToStripeCheckout(orderId) {
  const session = await startStripeCheckout(orderId);
  if (!session?.url) {
    throw new Error("Stripe did not return a payment link. Please try again.");
  }
  window.location.assign(session.url);
  return session;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Single confirm call — server re-fetches Checkout Session from Stripe. */
export async function confirmStripeCheckout(orderId) {
  try {
    const response = await API.post(
      `/orders/${encodeURIComponent(orderId)}/stripe-confirm`
    );
    return mapOrder(response.data?.order ?? response.data ?? {});
  } catch (err) {
    throw Object.assign(
      new Error(getApiErrorMessage(err, "Unable to confirm card payment.")),
      { status: err?.response?.status, response: err?.response }
    );
  }
}

/**
 * Sync Stripe → Upstart for demos / sandbox (no webhook required).
 * Retries briefly while Stripe finishes settling after redirect.
 */
export async function syncStripePayment(orderId, { attempts = 4, delayMs = 1200 } = {}) {
  let lastError = null;
  for (let i = 0; i < attempts; i += 1) {
    try {
      return await confirmStripeCheckout(orderId);
    } catch (err) {
      lastError = err;
      const msg = String(err?.message || "").toLowerCase();
      const retryable =
        msg.includes("payment_status") ||
        msg.includes("expected 'paid'") ||
        msg.includes("expected \"paid\"") ||
        msg.includes("not yet") ||
        msg.includes("too many");
      if (!retryable || i === attempts - 1) break;
      await sleep(delayMs * (i + 1));
    }
  }
  throw lastError ?? new Error("Unable to sync Stripe payment.");
}

export async function uploadPaymentProof(
  orderId,
  file,
  { notes, transactionReference } = {}
) {
  const formData = new FormData();
  formData.append("file", file);
  if (notes) formData.append("notes", notes);
  if (transactionReference) {
    formData.append("transactionReference", transactionReference);
  }
  const attempts = [
    () => API.post(`/orders/${encodeURIComponent(orderId)}/ibft-proof`, formData),
    () => API.post(`/orders/${encodeURIComponent(orderId)}/payment-proof`, formData),
  ];
  let lastError = null;
  for (const attempt of attempts) {
    try {
      const response = await attempt();
      return response.data ?? { success: true };
    } catch (err) {
      lastError = err;
      const status = err?.response?.status;
      if (status && status !== 404 && status !== 405) {
        throw Object.assign(
          new Error(getApiErrorMessage(err, "Unable to upload payment proof.")),
          { status, response: err.response }
        );
      }
    }
  }
  throw Object.assign(
    new Error(getApiErrorMessage(lastError, "Unable to upload payment proof.")),
    { status: lastError?.response?.status }
  );
}

export async function verifyPayment(orderId, { approved, adminComment } = {}) {
  try {
    const response = await API.post(
      `/orders/${encodeURIComponent(orderId)}/verify-payment`,
      {
        approved: Boolean(approved),
        adminComment: adminComment?.trim() || null,
      }
    );
    return mapOrder(response.data?.order ?? response.data ?? {});
  } catch (err) {
    throw Object.assign(
      new Error(getApiErrorMessage(err, "Unable to verify payment.")),
      { status: err?.response?.status, response: err?.response }
    );
  }
}

export async function markOutForDelivery(orderId) {
  try {
    const response = await API.post(
      `/orders/${encodeURIComponent(orderId)}/out-for-delivery`
    );
    return mapOrder(response.data?.order ?? response.data ?? {});
  } catch (err) {
    throw Object.assign(
      new Error(getApiErrorMessage(err, "Unable to mark out for delivery.")),
      { status: err?.response?.status, response: err?.response }
    );
  }
}

export async function markOrderReceived(orderId) {
  try {
    const response = await API.post(
      `/orders/${encodeURIComponent(orderId)}/mark-received`
    );
    return mapOrder(response.data?.order ?? response.data ?? {});
  } catch (err) {
    throw Object.assign(
      new Error(getApiErrorMessage(err, "Unable to confirm order received.")),
      { status: err?.response?.status, response: err?.response }
    );
  }
}

export async function cancelOrder(orderId, { reason, notes } = {}) {
  const payload = { reason: reason || notes || null };
  try {
    const response = await API.post(
      `/orders/${encodeURIComponent(orderId)}/cancel`,
      payload
    );
    return {
      order: mapOrder(
        response.data?.order ?? { id: orderId, status: "cancelled", ...payload }
      ),
    };
  } catch (err) {
    throw Object.assign(
      new Error(getApiErrorMessage(err, "Unable to cancel order.")),
      { status: err?.response?.status, response: err?.response }
    );
  }
}

export const CANCEL_REASONS = [
  "Changed mind",
  "Found a better price",
  "Wrong item ordered",
  "Delivery delay",
  "Payment issue",
  "Other",
];
