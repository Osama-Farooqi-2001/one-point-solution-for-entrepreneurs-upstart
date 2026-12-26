import {
  fetchInquiryInbox,
  fetchInquiryThreadList,
  fetchMyInquiries,
} from "../../src/api/inquiriesApi";
import { PERMISSIONS } from "../constants/permissions";
import { isAdminRole, normalizeRole, ROLES } from "../constants/roles";

export const INBOX_FILTERS = [
  { id: "all", label: "All" },
  { id: "chat", label: "Chats" },
  { id: "deal", label: "Deals" },
  { id: "support", label: "Support" },
];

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

  return {
    id: dealThreadId(item.inquiryId),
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
  const next = { ...thread, threadKind: kind };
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
  if (filter === "support") {
    return threads.filter((t) => t.threadKind === "support" || t.isSupport);
  }
  if (filter === "chat") return threads.filter((t) => t.threadKind === "chat");
  if (filter === "deal") return threads.filter((t) => t.threadKind === "deal");
  return threads;
}

export function threadKindLabel(thread) {
  if (thread?.threadKind === "deal") return "Deal";
  if (thread?.threadKind === "support" || thread?.isSupport) return "Support";
  return "Chat";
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
