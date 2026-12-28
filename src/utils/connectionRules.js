/**
 * Entrepreneur connection rules.
 * Favorite/bookmark remains a separate feature.
 */

import { normalizeApiRole } from "../api/apiUtils";

export const CONNECTION_STATUS = {
  PENDING: "pending",
  ACCEPTED: "accepted",
  DECLINED: "declined",
  CANCELLED: "cancelled",
};

export const CONNECTION_DIRECTION = {
  OUTGOING: "outgoing",
  INCOMING: "incoming",
  NONE: "none",
};

const ENTREPRENEUR = "entrepreneur";

/** Roles that entrepreneurs may send connection requests to. */
export const CONNECTABLE_PROVIDER_ROLES = new Set([
  "mentor",
  "vendor",
  "marketing",
  "courier",
]);

/** All roles entrepreneurs may Connect with (providers + fellow founders). */
export const CONNECTABLE_TARGET_ROLES = new Set([
  ENTREPRENEUR,
  "user",
  ...CONNECTABLE_PROVIDER_ROLES,
]);

/** Match backend ConnectionLimits.IntroMessageMaxLength */
export const INTRO_MESSAGE_MAX_LENGTH = 500;

export function normalizeConnectionStatus(value) {
  const raw = String(value ?? "")
    .trim()
    .toLowerCase();
  if (raw === "pending" || raw === "requested") return CONNECTION_STATUS.PENDING;
  if (raw === "accepted" || raw === "connected" || raw === "approved") {
    return CONNECTION_STATUS.ACCEPTED;
  }
  if (raw === "declined" || raw === "rejected" || raw === "denied") {
    return CONNECTION_STATUS.DECLINED;
  }
  if (raw === "cancelled" || raw === "canceled" || raw === "withdrawn") {
    return CONNECTION_STATUS.CANCELLED;
  }
  return raw || CONNECTION_STATUS.PENDING;
}

/** Entrepreneur may initiate Connect to mentors, vendors, agencies, couriers, and other entrepreneurs. */
export function canInitiateConnection(viewerRole, targetRole, viewerUserId, targetUserId) {
  if (!targetUserId || String(viewerUserId) === String(targetUserId)) return false;
  const viewer = normalizeApiRole(viewerRole);
  const target = normalizeApiRole(targetRole);
  // "user" is treated as entrepreneur on some sessions / legacy accounts.
  const viewerIsEntrepreneur = viewer === ENTREPRENEUR || viewer === "user";
  if (!viewerIsEntrepreneur) return false;
  if (target === "admin" || target === "superadmin") return false;
  // Require a known connectable role (aligned with backend RoleNormalizer).
  return CONNECTABLE_TARGET_ROLES.has(target);
}

/** Entrepreneurs and service providers use the My Connections hub. */
export function canAccessConnectionsHub(role) {
  const normalized = normalizeApiRole(role);
  return (
    normalized === ENTREPRENEUR ||
    CONNECTABLE_PROVIDER_ROLES.has(normalized) ||
    normalized === "user"
  );
}

export function getCurrentUserId() {
  return localStorage.getItem("userId") || localStorage.getItem("UserId") || "";
}

export function mapConnectionUser(dto = {}) {
  const firstName = dto.firstName ?? dto.FirstName ?? "";
  const middleName = dto.middleName ?? dto.MiddleName ?? "";
  const lastName = dto.lastName ?? dto.LastName ?? "";
  const userName = String(
    dto.userName ?? dto.username ?? dto.UserName ?? dto.Username ?? ""
  ).trim();
  const fullName =
    [firstName, middleName, lastName].filter(Boolean).join(" ").trim() ||
    dto.displayName ||
    dto.fullName ||
    dto.FullName ||
    userName ||
    "Member";

  return {
    userId: dto.userId ?? dto.id ?? dto.UserId ?? dto.Id,
    userName: userName || null,
    username: userName || null,
    fullName,
    displayName: fullName,
    role: normalizeApiRole(dto.role ?? dto.Role ?? ""),
    profileImageUrl:
      dto.profileImageUrl ??
      dto.profilePicture ??
      dto.ProfilePicture ??
      dto.avatarUrl ??
      dto.profilePictureUrl ??
      null,
    bio: dto.bio ?? "",
    // Left undefined when the API omits it, so "unknown" is never shown as "Unverified".
    isVerified: dto.isVerified ?? dto.IsVerified,
    verificationStatus: dto.verificationStatus ?? dto.VerificationStatus,
  };
}

/**
 * Map a connection request DTO.
 * @param {"incoming"|"outgoing"|"unknown"} directionHint
 */
export function mapConnectionRequest(dto = {}, directionHint = "unknown") {
  const status = normalizeConnectionStatus(
    dto.status ?? dto.Status ?? dto.connectionStatus ?? dto.state
  );

  // Flattened list item from GET /connections/incoming|outgoing|me
  const isFlatPeer =
    (dto.connectionId != null || dto.ConnectionId != null) &&
    (dto.userId != null || dto.UserId != null) &&
    !dto.requester &&
    !dto.Requester &&
    !dto.fromUser;

  if (isFlatPeer) {
    const peer = mapConnectionUser({
      userId: dto.userId ?? dto.UserId,
      fullName: dto.fullName ?? dto.FullName,
      userName: dto.userName ?? dto.username ?? dto.UserName,
      role: dto.role ?? dto.Role,
      profilePicture: dto.profilePicture ?? dto.ProfilePicture,
      profileImageUrl: dto.profileImageUrl,
      isVerified: dto.isVerified ?? dto.IsVerified,
      verificationStatus: dto.verificationStatus ?? dto.VerificationStatus,
    });
    const id = dto.connectionId ?? dto.ConnectionId ?? dto.id ?? dto.Id;
    const message = dto.introMessage ?? dto.IntroMessage ?? dto.message ?? "";
    const createdAt = dto.createdAt ?? dto.CreatedAt ?? null;

    if (directionHint === "incoming") {
      return {
        id,
        status,
        message,
        createdAt,
        respondedAt: null,
        requesterId: peer.userId,
        recipientId: getCurrentUserId() || null,
        requester: peer,
        recipient: { userId: getCurrentUserId() || null, fullName: "", displayName: "", role: "" },
        acknowledgedUnverifiedRisk: false,
      };
    }

    if (directionHint === "outgoing") {
      return {
        id,
        status,
        message,
        createdAt,
        respondedAt: null,
        requesterId: getCurrentUserId() || null,
        recipientId: peer.userId,
        requester: { userId: getCurrentUserId() || null, fullName: "", displayName: "", role: "" },
        recipient: peer,
        acknowledgedUnverifiedRisk: false,
      };
    }

    // Connected list / unknown — peer is the other party
    return {
      id,
      status,
      message,
      createdAt,
      respondedAt: null,
      requesterId: null,
      recipientId: peer.userId,
      requester: peer,
      recipient: peer,
      acknowledgedUnverifiedRisk: false,
    };
  }

  const requester = mapConnectionUser(
    dto.requester ?? dto.fromUser ?? dto.sender ?? dto.Requester ?? {}
  );
  const recipient = mapConnectionUser(
    dto.recipient ??
      dto.toUser ??
      dto.targetUser ??
      dto.target ??
      dto.Target ??
      dto.Recipient ??
      {}
  );
  const peerFallback = mapConnectionUser(dto.otherUser ?? dto.OtherUser ?? dto);

  return {
    id: dto.id ?? dto.requestId ?? dto.connectionRequestId ?? dto.connectionId ?? dto.Id,
    status,
    message: dto.message ?? dto.intro ?? dto.introduction ?? dto.introMessage ?? dto.IntroMessage ?? dto.Message ?? "",
    createdAt: dto.createdAt ?? dto.requestedAt ?? dto.CreatedAt ?? null,
    respondedAt: dto.respondedAt ?? dto.RespondedAt ?? null,
    requesterId:
      dto.requesterId ??
      dto.fromUserId ??
      dto.senderId ??
      requester.userId ??
      null,
    recipientId:
      dto.recipientId ??
      dto.toUserId ??
      dto.targetUserId ??
      recipient.userId ??
      null,
    requester: requester.userId ? requester : peerFallback,
    recipient: recipient.userId ? recipient : peerFallback,
    acknowledgedUnverifiedRisk: Boolean(
      dto.acknowledgedUnverifiedRisk ?? dto.AcknowledgedUnverifiedRisk ?? dto.unverifiedRiskAcknowledged
    ),
  };
}

/**
 * Map GET /connections/status/{id} which returns ConnectionStatus / ConnectionId.
 */
export function mapConnectionStatusPayload(dto = {}) {
  const labelRaw = String(
    dto.connectionStatus ?? dto.ConnectionStatus ?? dto.status ?? dto.state ?? ""
  )
    .trim()
    .toLowerCase()
    .replace(/[_\s-]/g, "");

  const requestId =
    dto.connectionId ??
    dto.ConnectionId ??
    dto.requestId ??
    dto.id ??
    dto.connectionRequestId ??
    null;

  if (
    labelRaw === "connected" ||
    labelRaw === "accepted" ||
    labelRaw === "approved"
  ) {
    return {
      status: CONNECTION_STATUS.ACCEPTED,
      direction: CONNECTION_DIRECTION.NONE,
      requestId,
      message: dto.message ?? dto.intro ?? "",
      connected: true,
      isConnected: true,
    };
  }

  if (
    labelRaw === "pendingoutgoing" ||
    labelRaw === "outgoing" ||
    labelRaw === "sent"
  ) {
    return {
      status: CONNECTION_STATUS.PENDING,
      direction: CONNECTION_DIRECTION.OUTGOING,
      requestId,
      message: dto.message ?? dto.intro ?? "",
      connected: false,
      isConnected: false,
    };
  }

  if (
    labelRaw === "pendingincoming" ||
    labelRaw === "incoming" ||
    labelRaw === "received"
  ) {
    return {
      status: CONNECTION_STATUS.PENDING,
      direction: CONNECTION_DIRECTION.INCOMING,
      requestId,
      message: dto.message ?? dto.intro ?? "",
      connected: false,
      isConnected: false,
    };
  }

  // Declined / cancelled / none → Connect available again
  if (
    labelRaw === "declined" ||
    labelRaw === "cancelled" ||
    labelRaw === "canceled" ||
    labelRaw === "none" ||
    !labelRaw
  ) {
    return {
      status: null,
      direction: CONNECTION_DIRECTION.NONE,
      requestId: null,
      message: "",
      connected: false,
      isConnected: false,
    };
  }

  // Fallback: older payload shape with separate direction
  const statusRaw = dto.status ?? dto.connectionStatus ?? dto.state ?? "";
  const status = statusRaw ? normalizeConnectionStatus(statusRaw) : null;
  const directionRaw = String(dto.direction ?? dto.Direction ?? "")
    .trim()
    .toLowerCase();

  let direction = CONNECTION_DIRECTION.NONE;
  if (directionRaw === "outgoing" || directionRaw === "sent") {
    direction = CONNECTION_DIRECTION.OUTGOING;
  } else if (directionRaw === "incoming" || directionRaw === "received") {
    direction = CONNECTION_DIRECTION.INCOMING;
  } else if (requestId) {
    const me = String(getCurrentUserId());
    const requesterId = String(dto.requesterId ?? dto.fromUserId ?? "");
    const recipientId = String(dto.recipientId ?? dto.toUserId ?? "");
    if (me && requesterId === me) direction = CONNECTION_DIRECTION.OUTGOING;
    else if (me && recipientId === me) direction = CONNECTION_DIRECTION.INCOMING;
  }

  const connected =
    status === CONNECTION_STATUS.ACCEPTED || Boolean(dto.isConnected ?? dto.connected);

  return {
    status,
    direction,
    requestId,
    message: dto.message ?? dto.intro ?? "",
    connected,
    isConnected: connected,
  };
}

export function getOutgoingActionLabel(status) {
  switch (normalizeConnectionStatus(status)) {
    case CONNECTION_STATUS.PENDING:
      return "Request sent";
    case CONNECTION_STATUS.ACCEPTED:
      return "Connected";
    case CONNECTION_STATUS.DECLINED:
    case CONNECTION_STATUS.CANCELLED:
    default:
      return "Connect";
  }
}
