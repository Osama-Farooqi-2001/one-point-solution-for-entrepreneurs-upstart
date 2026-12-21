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
    preview: dto.preview ?? dto.Preview ?? "",
    replyCount: dto.replyCount ?? dto.ReplyCount ?? 0,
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

export async function fetchInquiryDetail(inquiryId) {
  const response = await API.get(`/inquiries/${inquiryId}`);
  return mapInquiryItem(response.data?.inquiry ?? response.data?.item ?? response.data);
}

export async function replyToInquiry(inquiryId, message) {
  const response = await API.post(`/inquiries/${inquiryId}/reply`, { message });
  return mapInquiryItem(response.data?.inquiry ?? response.data?.item ?? response.data);
}
