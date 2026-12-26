import API from "./api";
import { normalizeList } from "./apiUtils";
import { getApiErrorMessage } from "./authApi";
import { resolveMediaUrl } from "../utils/profileUtils";

const ONE_HOUR_MS = 60 * 60 * 1000;
export const MESSAGE_MAX_LENGTH = 4000;
export const UPSTART_ADMIN_LABEL = "Upstart Admin";
export const UPSTART_LOGO_SRC = "/images/upstart-logo.png";

function toError(err, fallback) {
  const error = new Error(getApiErrorMessage(err, fallback));
  error.cause = err;
  error.response = err?.response;
  error.status = err?.response?.status;
  return error;
}

function currentUserId() {
  return String(localStorage.getItem("userId") || localStorage.getItem("UserId") || "").trim();
}

function firstAvatar(...candidates) {
  for (const value of candidates) {
    if (typeof value === "string" && value.trim()) {
      const resolved = resolveMediaUrl(value.trim());
      if (resolved) return resolved;
    }
  }
  return null;
}

function isSupportRole(role) {
  const value = String(role || "").trim().toLowerCase();
  return value === "support" || value === "upstart" || value === "upstart-admin" || value === "upstart admin";
}

function mapThread(dto = {}) {
  const isSupport = Boolean(dto.isSupportThread ?? dto.IsSupportThread);
  const role = dto.otherRole ?? dto.OtherRole ?? dto.role ?? (isSupport ? "support" : "");
  const explicitLogo = dto.usePlatformLogo ?? dto.UsePlatformLogo;
  // Platform logo only for the Upstart Admin peer — never for the other person in a support thread.
  const usePlatformLogo =
    explicitLogo === true ||
    explicitLogo === false
      ? Boolean(explicitLogo)
      : isSupport && isSupportRole(role);

  const avatarUrl = usePlatformLogo
    ? UPSTART_LOGO_SRC
    : firstAvatar(
        dto.avatarUrl,
        dto.AvatarUrl,
        dto.profileImageUrl,
        dto.ProfileImageUrl,
        dto.otherAvatarUrl,
        dto.OtherAvatarUrl
      );

  return {
    id: String(dto.id ?? dto.Id ?? dto.threadId ?? ""),
    userId: String(dto.otherUserId ?? dto.OtherUserId ?? dto.userId ?? ""),
    displayName:
      dto.otherDisplayName ??
      dto.OtherDisplayName ??
      dto.displayName ??
      (usePlatformLogo ? UPSTART_ADMIN_LABEL : "Member"),
    role,
    pinned: Boolean(dto.isPinned ?? dto.IsPinned) || (isSupport && usePlatformLogo),
    isSupport,
    usePlatformLogo,
    lastMessage:
      dto.lastMessagePreview ?? dto.LastMessagePreview ?? dto.lastMessage ?? "",
    lastMessageAt: dto.lastMessageAt ?? dto.LastMessageAt ?? null,
    unreadCount: Number(dto.unreadCount ?? dto.UnreadCount ?? 0),
    hasUnreadOverOneHour: Boolean(
      dto.hasUnreadOverOneHour ?? dto.HasUnreadOverOneHour
    ),
    unreadSince: dto.unreadSince ?? dto.firstUnreadAt ?? null,
    avatarUrl,
  };
}

function mapMessage(dto = {}, viewerId = currentUserId()) {
  const senderId = String(dto.senderId ?? dto.SenderId ?? "");
  const flaggedMine = dto.isMine ?? dto.IsMine;
  const senderIsPlatform = Boolean(dto.senderIsPlatform ?? dto.SenderIsPlatform);
  return {
    id: dto.id ?? dto.Id ?? dto.messageId,
    threadId: dto.threadId ?? dto.ThreadId ?? dto.conversationId,
    body: dto.content ?? dto.Content ?? dto.body ?? dto.message ?? "",
    sentAt: dto.sentAt ?? dto.SentAt ?? dto.createdAt ?? null,
    senderId,
    senderAvatarUrl: senderIsPlatform
      ? UPSTART_LOGO_SRC
      : firstAvatar(dto.senderAvatarUrl, dto.SenderAvatarUrl, dto.avatarUrl, dto.AvatarUrl),
    senderIsPlatform,
    mine:
      flaggedMine === true ||
      flaggedMine === false
        ? Boolean(flaggedMine)
        : Boolean(viewerId && senderId && senderId === viewerId),
  };
}

function mapConversationDetail(data = {}) {
  const id = data.id ?? data.Id;
  const messages = data.messages ?? data.Messages ?? [];
  const isSupport = Boolean(data.isSupportThread ?? data.IsSupportThread);
  const otherRole = data.otherRole ?? data.OtherRole ?? "";
  const explicitLogo = data.usePlatformLogo ?? data.UsePlatformLogo;
  const usePlatformLogo =
    explicitLogo === true ||
    explicitLogo === false
      ? Boolean(explicitLogo)
      : isSupport && isSupportRole(otherRole);

  return {
    id: id != null ? String(id) : "",
    title: data.title ?? data.Title ?? "",
    isSupport,
    usePlatformLogo,
    otherUserId: String(data.otherUserId ?? data.OtherUserId ?? ""),
    otherDisplayName: data.otherDisplayName ?? data.OtherDisplayName ?? "",
    otherRole,
    otherAvatarUrl: usePlatformLogo
      ? UPSTART_LOGO_SRC
      : firstAvatar(
          data.otherAvatarUrl,
          data.OtherAvatarUrl,
          data.avatarUrl,
          data.AvatarUrl,
          data.profileImageUrl,
          data.ProfileImageUrl
        ),
    messages: (Array.isArray(messages) ? messages : []).map((row) => {
      const mapped = mapMessage(row);
      // Peer photo from conversation detail when a message omits SenderAvatarUrl.
      if (
        !mapped.mine &&
        !mapped.senderIsPlatform &&
        !usePlatformLogo &&
        !mapped.senderAvatarUrl
      ) {
        mapped.senderAvatarUrl = firstAvatar(
          data.otherAvatarUrl,
          data.OtherAvatarUrl,
          data.avatarUrl,
          data.AvatarUrl,
          data.profileImageUrl,
          data.ProfileImageUrl
        );
      }
      if (
        mapped.senderIsPlatform ||
        (!mapped.mine && usePlatformLogo)
      ) {
        mapped.senderIsPlatform = true;
        mapped.senderAvatarUrl = UPSTART_LOGO_SRC;
      }
      return mapped;
    }),
  };
}

function isSupportInboxThread(thread) {
  const name = String(thread?.displayName || "").trim().toLowerCase();
  const role = String(thread?.role || "").trim().toLowerCase();
  return Boolean(thread?.isSupport) || role === "support" || name === "upstart support";
}

function dedupeSupportThreads(threads) {
  const support = [];
  const rest = [];
  threads.forEach((thread) => {
    if (isSupportInboxThread(thread)) support.push(thread);
    else rest.push(thread);
  });
  if (support.length <= 1) return threads;

  support.sort((a, b) => {
    const supportRank = Number(Boolean(b.isSupport)) - Number(Boolean(a.isSupport));
    if (supportRank !== 0) return supportRank;
    return new Date(b.lastMessageAt || 0) - new Date(a.lastMessageAt || 0);
  });

  const kept = {
    ...support[0],
    displayName: "Upstart Support",
    role: "support",
    isSupport: true,
    usePlatformLogo: true,
    pinned: true,
    unreadCount: support.reduce((sum, thread) => sum + (Number(thread.unreadCount) || 0), 0),
  };
  return [kept, ...rest];
}

export async function fetchInboxThreads() {
  try {
    const response = await API.get("/messages/conversations");
    return dedupeSupportThreads(normalizeList(response.data).map(mapThread));
  } catch (err) {
    throw toError(err, "Unable to load messages.");
  }
}

export async function fetchThreadMessages(threadId) {
  try {
    const response = await API.get(
      `/messages/conversations/${encodeURIComponent(threadId)}`
    );
    const detail = mapConversationDetail(response.data);
    return {
      messages: detail.messages,
      otherAvatarUrl: detail.otherAvatarUrl,
      usePlatformLogo: detail.usePlatformLogo,
      otherDisplayName: detail.otherDisplayName,
      otherRole: detail.otherRole,
      otherUserId: detail.otherUserId,
      isSupport: detail.isSupport,
    };
  } catch (err) {
    throw toError(err, "Unable to load conversation.");
  }
}

export async function sendThreadMessage(threadId, body) {
  try {
    const response = await API.post(
      `/messages/conversations/${encodeURIComponent(threadId)}/messages`,
      { content: String(body || "").trim() }
    );
    return mapMessage(response.data);
  } catch (err) {
    throw toError(err, "Message could not be sent.");
  }
}

export async function startConversation(otherUserId, initialMessage) {
  try {
    const response = await API.post("/messages/conversations", {
      otherUserId,
      initialMessage: String(initialMessage || "").trim() || undefined,
    });
    return mapConversationDetail(response.data);
  } catch (err) {
    throw toError(err, "Unable to start conversation.");
  }
}

export async function markConversationRead(threadId) {
  try {
    await API.post(
      `/messages/conversations/${encodeURIComponent(threadId)}/read`
    );
  } catch {
    /* non-fatal */
  }
}

export function isUnreadOverOneHour(thread) {
  if (thread?.hasUnreadOverOneHour) return true;
  if (!thread?.unreadCount || !thread?.unreadSince) return false;
  const since = new Date(thread.unreadSince).getTime();
  if (Number.isNaN(since)) return false;
  return Date.now() - since >= ONE_HOUR_MS;
}

export async function fetchUnreadMessageCount() {
  try {
    const response = await API.get("/messages/unread-count");
    const data = response.data;
    if (typeof data === "number") return data;
    return Number(data?.count ?? data?.unreadCount ?? data?.UnreadCount ?? 0) || 0;
  } catch {
    return 0;
  }
}
