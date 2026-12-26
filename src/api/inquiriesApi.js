import API from "./api";
import { normalizeList } from "./apiUtils";

export function mapInquiryItem(dto = {}) {
  return {
    inquiryId: dto.inquiryId ?? dto.InquiryId ?? dto.id,
    subject: dto.subject ?? dto.Subject ?? "",
    category: dto.category ?? dto.Category ?? "General",
    status: dto.status ?? dto.Status ?? "Open",
    createdAt: dto.createdAt ?? dto.CreatedAt,
    fromUserId: dto.fromUserId ?? dto.FromUserId,
    fromName: dto.fromName ?? dto.FromName ?? "User",
    fromEmail: dto.fromEmail ?? dto.FromEmail ?? null,
    toUserId: dto.toUserId ?? dto.ToUserId ?? null,
    toName: dto.toName ?? dto.ToName ?? null,
    fromRole: dto.fromRole ?? dto.FromRole ?? null,
    toRole: dto.toRole ?? dto.ToRole ?? null,
    preview: dto.preview ?? dto.Preview ?? "",
    lastMessage: dto.lastMessage ?? dto.LastMessage ?? "",
    lastMessageAt: dto.lastMessageAt ?? dto.LastMessageAt ?? dto.createdAt ?? dto.CreatedAt,
    replyCount: dto.replyCount ?? dto.ReplyCount ?? 0,
    unreadCount: Number(dto.unreadCount ?? dto.UnreadCount ?? 0) || 0,
    isSupport: Boolean(dto.isSupport ?? dto.IsSupport),
    message: dto.message ?? dto.Message ?? "",
    replies: Array.isArray(dto.replies ?? dto.Replies)
      ? (dto.replies ?? dto.Replies).map((r) => ({
          replyId: r.replyId ?? r.ReplyId ?? r.id,
          fromUserId: r.fromUserId ?? r.FromUserId,
          fromName: r.fromName ?? r.FromName ?? "User",
          message: r.message ?? r.Message ?? "",
          createdAt: r.createdAt ?? r.CreatedAt,
        }))
      : [],
  };
}

export async function createInquiry(payload) {
  const response = await API.post("/inquiries", payload);
  return mapInquiryItem(response.data?.inquiry ?? response.data?.item ?? response.data);
}

export async function requestQuote({
  toUserId,
  subject,
  message,
  category = "BulkQuote",
} = {}) {
  const response = await API.post("/inquiries/quote", {
    toUserId,
    subject,
    message,
    category,
  });
  return mapInquiryItem(response.data?.inquiry ?? response.data?.item ?? response.data);
}

export async function fetchMyInquiries() {
  const response = await API.get("/inquiries/mine");
  return normalizeList(response.data).map(mapInquiryItem);
}

export async function fetchInquiryInbox() {
  const response = await API.get("/inquiries/inbox");
  return normalizeList(response.data).map(mapInquiryItem);
}

export async function fetchInquiryThreadList() {
  const response = await API.get("/inquiries/threads");
  return normalizeList(response.data).map(mapInquiryItem);
}

export async function fetchInquiryUnreadCount() {
  try {
    const response = await API.get("/inquiries/unread-count");
    const data = response.data;
    if (typeof data === "number") return data;
    return Number(data?.count ?? data?.unreadCount ?? data?.UnreadCount ?? 0) || 0;
  } catch {
    return 0;
  }
}

export async function markInquiryRead(inquiryId) {
  try {
    await API.post(`/inquiries/${encodeURIComponent(inquiryId)}/read`);
  } catch {
    /* non-fatal */
  }
}

export async function fetchInquiryDetail(inquiryId) {
  const response = await API.get(`/inquiries/${inquiryId}`);
  return mapInquiryItem(response.data?.inquiry ?? response.data?.item ?? response.data);
}

export async function replyToInquiry(inquiryId, message) {
  const response = await API.post(`/inquiries/${inquiryId}/reply`, { message });
  return mapInquiryItem(response.data?.inquiry ?? response.data?.item ?? response.data);
}
