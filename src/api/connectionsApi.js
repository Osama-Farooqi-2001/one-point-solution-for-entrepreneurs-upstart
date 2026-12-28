import API from "./api";
import { normalizeList } from "./apiUtils";
import { getApiErrorMessage } from "./authApi";
import {
  mapConnectionRequest,
  mapConnectionStatusPayload,
  mapConnectionUser,
} from "../utils/connectionRules";

/**
 * Locked connections API contract (canonical routes only):
 * POST   /connections
 * GET    /connections/incoming
 * GET    /connections/outgoing
 * GET    /connections/me
 * GET    /connections/status/{userId}
 * POST   /connections/{id}/accept|decline|cancel|revoke
 */

function toError(err, fallback) {
  const error = new Error(getApiErrorMessage(err, fallback));
  error.cause = err;
  error.response = err?.response;
  error.status = err?.response?.status;
  return error;
}

async function getJson(path, fallback) {
  try {
    const response = await API.get(path);
    return response.data;
  } catch (err) {
    throw toError(err, fallback);
  }
}

async function postJson(path, body, fallback) {
  try {
    const response = await API.post(path, body);
    return response.data;
  } catch (err) {
    throw toError(err, fallback);
  }
}

/** Send a connection request (Entrepreneur → provider / entrepreneur). */
export async function sendConnectionRequest({
  targetUserId,
  message = "",
  acknowledgedUnverifiedRisk = false,
}) {
  const intro = String(message || "").trim() || null;
  const data = await postJson(
    "/connections",
    {
      targetUserId,
      introMessage: intro,
      unverifiedRiskAcknowledged: Boolean(acknowledgedUnverifiedRisk),
    },
    "Unable to send connection request."
  );

  return mapConnectionRequest(data?.connection ?? data?.request ?? data);
}

export async function fetchIncomingConnectionRequests() {
  try {
    const data = await getJson(
      "/connections/incoming",
      "Unable to load incoming requests."
    );
    return normalizeList(data?.items ?? data?.requests ?? data).map((item) =>
      mapConnectionRequest(item, "incoming")
    );
  } catch (err) {
    if (err.status === 404) return [];
    throw err;
  }
}

export async function fetchOutgoingConnectionRequests() {
  try {
    const data = await getJson(
      "/connections/outgoing",
      "Unable to load outgoing requests."
    );
    return normalizeList(data?.items ?? data?.requests ?? data).map((item) =>
      mapConnectionRequest(item, "outgoing")
    );
  } catch (err) {
    if (err.status === 404) return [];
    throw err;
  }
}

export async function acceptConnectionRequest(requestId) {
  const id = encodeURIComponent(requestId);
  const data = await postJson(
    `/connections/${id}/accept`,
    {},
    "Unable to accept connection request."
  );
  return mapConnectionRequest(data?.connection ?? data?.request ?? data);
}

export async function declineConnectionRequest(requestId) {
  const id = encodeURIComponent(requestId);
  const data = await postJson(
    `/connections/${id}/decline`,
    {},
    "Unable to decline connection request."
  );
  return mapConnectionRequest(data?.connection ?? data?.request ?? data);
}

export async function cancelConnectionRequest(requestId) {
  const id = encodeURIComponent(requestId);
  const data = await postJson(
    `/connections/${id}/cancel`,
    {},
    "Unable to cancel connection request."
  );
  return mapConnectionRequest(data?.connection ?? data?.request ?? data);
}

/** End an accepted connection (either participant). */
export async function revokeConnection(connectionId) {
  const id = encodeURIComponent(connectionId);
  const data = await postJson(
    `/connections/${id}/revoke`,
    {},
    "Unable to revoke connection."
  );
  return mapConnectionRequest(data?.connection ?? data?.request ?? data);
}

export async function fetchConnectedUsers() {
  try {
    const data = await getJson("/connections/me", "Unable to load connections.");
    const list = normalizeList(
      data?.items ?? data?.connections ?? data?.users ?? data
    );
    return list.map((item) => {
      if (item.user || item.peer || item.connectedUser) {
        return {
          ...mapConnectionUser(item.user ?? item.peer ?? item.connectedUser),
          connectedAt: item.connectedAt ?? item.acceptedAt ?? null,
          connectionId: item.id ?? item.connectionId,
        };
      }
      return {
        ...mapConnectionUser({
          userId: item.userId ?? item.UserId,
          fullName: item.fullName ?? item.FullName,
          userName: item.userName ?? item.username ?? item.UserName,
          role: item.role ?? item.Role,
          profilePicture: item.profilePicture ?? item.ProfilePicture,
          profileImageUrl: item.profileImageUrl,
          isVerified: item.isVerified ?? item.IsVerified,
          verificationStatus: item.verificationStatus ?? item.VerificationStatus,
        }),
        connectedAt: item.createdAt ?? item.CreatedAt ?? null,
        connectionId: item.connectionId ?? item.ConnectionId ?? item.id,
      };
    });
  } catch (err) {
    if (err.status === 404) return [];
    throw err;
  }
}

/** Connection status relative to another user (for Public Profile / card CTA). */
export async function fetchConnectionStatus(userId) {
  const id = encodeURIComponent(userId);
  try {
    const data = await getJson(
      `/connections/status/${id}`,
      "Unable to load connection status."
    );
    return mapConnectionStatusPayload(data?.status ?? data?.connection ?? data);
  } catch (err) {
    if (err.status === 404) {
      return mapConnectionStatusPayload({ connectionStatus: "None" });
    }
    throw err;
  }
}

/**
 * Batch connection status for many peers (reduces N+1 on Discover grids).
 * Falls back to parallel single-status calls if batch route is unavailable.
 */
export async function fetchConnectionStatuses(userIds = []) {
  const ids = [...new Set(userIds.map((id) => String(id || "").trim()).filter(Boolean))];
  if (!ids.length) return {};

  try {
    const response = await API.post("/connections/status/batch", { userIds: ids });
    const rows = normalizeList(
      response.data?.items ?? response.data?.statuses ?? response.data
    );
    const map = {};
    for (const row of rows) {
      const peerId = String(
        row.otherUserId ??
          row.OtherUserId ??
          row.userId ??
          row.targetUserId ??
          row.UserId ??
          ""
      );
      if (!peerId) continue;
      map[peerId] = mapConnectionStatusPayload(row);
    }
    return map;
  } catch {
    const entries = await Promise.all(
      ids.map(async (id) => {
        try {
          return [id, await fetchConnectionStatus(id)];
        } catch {
          return [id, mapConnectionStatusPayload({ connectionStatus: "None" })];
        }
      })
    );
    return Object.fromEntries(entries);
  }
}

/** Friendly message for duplicate / conflict responses. */
export function getConnectionApiMessage(err, fallback = "Something went wrong.") {
  const status = err?.status ?? err?.response?.status;
  const raw = getApiErrorMessage(err?.cause || err, "");
  const lower = String(raw).toLowerCase();

  if (
    status === 409 ||
    /already pending|already sent|duplicate|pending request|already exists/i.test(lower)
  ) {
    return "Connection request is already pending";
  }
  if (/already connected|already accepted/i.test(lower)) {
    return "You are already connected";
  }
  if (/not allowed|forbidden|cannot connect|not permitted|only entrepreneurs/i.test(lower)) {
    return "You cannot send a connection request to this user";
  }
  if (/not verified|unverified-risk|acknowledge/i.test(lower)) {
    return raw || "Please acknowledge the unverified-user warning before connecting.";
  }
  if (raw && !/exception|stack|sql|internal server/i.test(raw)) {
    return raw;
  }
  return fallback;
}
