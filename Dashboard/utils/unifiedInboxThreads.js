import {
  fetchInquiryInbox,
  fetchInquiryThreadList,
  fetchMyInquiries,
} from "../../src/api/inquiriesApi";
import { PERMISSIONS } from "../constants/permissions";
import { isAdminRole, normalizeRole, ROLES } from "../constants/roles";

export const INBOX_FILTERS = [
  { id: "all", label: "All" },
  { id: "message", label: "Messages" },
  { id: "bulk_order", label: "Bulk Orders" },
  { id: "pricing_request", label: "Pricing" },
  { id: "support", label: "Support" },
];

export const CONVERSATION_TYPES = {
  MESSAGE: "message",
  BULK_ORDER: "bulk_order",
  PRICING_REQUEST: "pricing_request",
  BOOKING: "booking",
  SUPPORT: "support",
};

export function dealThreadId(inquiryId) {
  return `deal:${inquiryId}`;
}

export function parseUnifiedThreadId(id) {
  const raw = String(id || "");
  if (raw.startsWith("deal:")) {
    const inquiryId = Number(raw.slice(5));
    return {
      kind: "deal",
      inquiryId: Number.isFinite(inquiryId) ? inquiryId : null,
      conversationId: null,
    };
  }
  return { kind: "chat", inquiryId: null, conversationId: raw };
}

function prettyRole(role) {
  const value = normalizeRole(role);
  if (!value || value === "deal" || value === "support") return "";
  if (value === ROLES.USER) return "Entrepreneur";
  if (value === ROLES.MARKETING) return "Marketing";
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function inferDealPeerRole(item, isRecipient) {
  if (isRecipient) return item?.fromRole || ROLES.ENTREPRENEUR;
  if (item?.toRole) return item.toRole;
  const category = String(item?.category || "").toLowerCase();
  if (category.includes("bulk")) return ROLES.VENDOR;
  if (category.includes("pric")) return ROLES.MARKETING;
  return ROLES.MENTOR;
}

function prettyCategory(category) {
  const raw = String(category || "").trim();
  if (!raw) return "Inquiry";
  return raw
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function isSupportInquiryItem(item, auth) {
  if (item?.isSupport) return true;
  if (isAdminRole(auth?.role, auth?.isSuperAdmin)) return true;
  if (!item?.toUserId) return true;
  const toName = String(item.toName || "").toLowerCase();
  return toName.includes("support") || toName === "upstart admin";
}

export function mapInquiryToThread(item, auth) {
  const support = isSupportInquiryItem(item, auth);
  const viewerId = currentViewerId();
  const isRecipient = Boolean(viewerId) && String(item.fromUserId || "") !== viewerId;
  const displayName = support
    ? isRecipient
      ? item.fromName || "Contact Us"
      : item.toName || "Upstart Support"
    : isRecipient
      ? item.fromName || "User"
      : item.toName || item.subject || "Provider";
  const preview = item.subject || item.preview || prettyCategory(item.category);
  const peerRole = support ? "support" : inferDealPeerRole(item, isRecipient);

  // Map category to conversation type
  let conversationType = "bulk_order";
  const category = String(item.category || "").toLowerCase();
  if (category.includes("pricing") || category.includes("quote")) {
    conversationType = "pricing_request";
  } else if (support) {
    conversationType = "support";
  }

  return {
    id: dealThreadId(item.inquiryId),
    type: conversationType,
    threadKind: support ? "support" : "deal",
    inquiryId: item.inquiryId,
    userId: String((isRecipient ? item.fromUserId : item.toUserId) || ""),
    displayName,
    role: peerRole,
    peerRole,
    pinned: false,
    isSupport: support,
    usePlatformLogo: Boolean(support && !isRecipient),
    lastMessage: preview,
    roleLine: "",
    lastMessageAt: item.lastMessageAt || item.createdAt,
    unreadCount: Number(item.unreadCount) || 0,
    hasUnreadOverOneHour: false,
    dealMeta: {
      subject: item.subject,
      category: prettyCategory(item.category),
      status: item.status || "Open",
    },
    avatarUrl: null,
  };
}

export function annotateChatThread(thread) {
  const kind = thread.isSupport ? "support" : "chat";
  const type = thread.isSupport ? "support" : "message";
  const next = { ...thread, threadKind: kind, type };
  return { ...next, roleLine: buildRoleLine(next) };
}

export function mergeUnifiedThreads(chatThreads, inquiryThreads) {
  const combined = [...chatThreads, ...inquiryThreads];
  return combined.sort((a, b) => {
    const pinA = Boolean(a.pinned || (a.threadKind === "support" && a.isSupport && !a.inquiryId));
    const pinB = Boolean(b.pinned || (b.threadKind === "support" && b.isSupport && !b.inquiryId));
    if (pinA !== pinB) return pinA ? -1 : 1;
    const ta = new Date(a.lastMessageAt || 0).getTime();
    const tb = new Date(b.lastMessageAt || 0).getTime();
    return tb - ta;
  });
}

export function filterUnifiedThreads(threads, filter) {
  if (!filter || filter === "all") return threads;

  // Support both old (threadKind) and new (type) field names
  if (filter === "support") {
    return threads.filter((t) => t.type === "support" || t.threadKind === "support" || t.isSupport);
  }
  if (filter === "message") {
    return threads.filter((t) => t.type === "message" || (t.threadKind === "chat" && !t.isSupport));
  }
  if (filter === "bulk_order") {
    return threads.filter((t) => t.type === "bulk_order" || (t.threadKind === "deal" && String(t.dealMeta?.category || "").toLowerCase().includes("bulk")));
  }
  if (filter === "pricing_request") {
    return threads.filter((t) => t.type === "pricing_request" || (t.threadKind === "deal" && String(t.dealMeta?.category || "").toLowerCase().includes("pricing")));
  }
  if (filter === "chat") return threads.filter((t) => t.threadKind === "chat" && !t.isSupport);
  if (filter === "deal") return threads.filter((t) => t.threadKind === "deal");

  return threads;
}

export function threadKindLabel(thread) {
  const type = thread?.type || thread?.threadKind;
  if (type === "bulk_order") return "Bulk Order";
  if (type === "pricing_request") return "Pricing Request";
  if (type === "booking") return "Booking";
  if (type === "support" || thread?.isSupport) return "Support";
  if (type === "deal") return "Deal";
  return "Message";
}

export function getIconName(thread) {
  const type = thread?.type || thread?.threadKind;
  if (type === "bulk_order") return "briefcase";
  if (type === "pricing_request") return "dollar-sign";
  if (type === "booking") return "calendar";
  if (type === "support") return "help-circle";
  if (type === "deal") return "briefcase";
  return "message-circle";
}

export function getIconColor(thread) {
  const type = thread?.type || thread?.threadKind;
  if (type === "bulk_order") return "text-amber-600";
  if (type === "pricing_request") return "text-green-600";
  if (type === "booking") return "text-blue-600";
  if (type === "support") return "text-blue-600";
  if (type === "deal") return "text-amber-600";
  return "text-slate-600";
}

export function buildRoleLine(thread) {
  if (thread?.inquiryId && (thread.threadKind === "support" || thread.isSupport)) {
    return thread.usePlatformLogo ? "Platform support" : "Contact Us";
  }
  if (thread?.threadKind === "support" || thread?.isSupport) {
    return "Platform support";
  }
  if (thread?.threadKind === "deal") {
    const role = prettyRole(thread.peerRole) || prettyRole(thread.role) || "Provider";
    return `${role} · business thread`;
  }
  const role = prettyRole(thread?.role);
  return role ? `${role} · connected` : "Connected";
}

export function inquiryDetailToMessages(detail, myUserId) {
  if (!detail) return [];
  const mine = String(myUserId || "");
  const rows = [
    {
      id: `inq-${detail.inquiryId}-root`,
      body: detail.message || "",
      sentAt: detail.createdAt,
      mine: String(detail.fromUserId || "") === mine,
      senderId: detail.fromUserId,
    },
  ];
  (detail.replies || []).forEach((reply, index) => {
    rows.push({
      id: reply.replyId ?? `inq-${detail.inquiryId}-reply-${index}`,
      body: reply.message || "",
      sentAt: reply.createdAt,
      mine: String(reply.fromUserId || "") === mine,
      senderId: reply.fromUserId,
    });
  });
  return rows;
}

export async function fetchInquiryThreads(auth) {
  const hasPermission = auth?.hasPermission;
  if (!hasPermission) return [];
  if (
    !hasPermission(PERMISSIONS.INQUIRIES_INBOX) &&
    !hasPermission(PERMISSIONS.INQUIRIES_MINE)
  ) {
    return [];
  }

  try {
    let items = [];
    try {
      items = await fetchInquiryThreadList();
    } catch {
      if (hasPermission(PERMISSIONS.INQUIRIES_INBOX)) {
        items = await fetchInquiryInbox();
      } else {
        items = await fetchMyInquiries();
      }
    }
    return items.map((item) => {
      const thread = mapInquiryToThread(item, auth);
      return { ...thread, roleLine: buildRoleLine(thread) };
    });
  } catch {
    return [];
  }
}

export function currentViewerId() {
  return String(localStorage.getItem("userId") || localStorage.getItem("UserId") || "").trim();
}
