import API from "../api/api";
import { getApiErrorMessage } from "../api/authApi";
import { resolveMediaUrl } from "./profileUtils";

const DOC_TYPES = {
  "cnic-front": "cnic-front",
  cnicfront: "cnic-front",
  cnic_front: "cnic-front",
  front: "cnic-front",
  "cnic-back": "cnic-back",
  cnicback: "cnic-back",
  cnic_back: "cnic-back",
  back: "cnic-back",
  ntn: "ntn",
  ntndocument: "ntn",
  profilepicture: "profile-picture",
  profileimage: "profile-picture",
  avatar: "profile-picture",
};

export function normalizeDocumentType(type) {
  const key = String(type || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-");
  return DOC_TYPES[key] || DOC_TYPES[key.replace(/_/g, "-")] || key;
}

/** Canonical self document API path (JWT required). */
export function getMyDocumentApiPath(type) {
  const normalized = normalizeDocumentType(type);
  if (!normalized) return null;
  return `/profiles/me/documents/${normalized}`;
}

/** Canonical admin document API path for another user (JWT required). */
export function getAdminDocumentApiPath(userId, type) {
  if (!userId) return null;
  const normalized = normalizeDocumentType(type);
  if (!normalized) return null;
  const id = encodeURIComponent(userId);
  return `/admin/users/${id}/documents/${normalized}`;
}

/**
 * Absolute URL for display/links. Protected API document paths still need
 * openAuthenticatedDocument() — browsers will not send Bearer on <a href>.
 */
export function buildDocumentViewUrl(type, { userId = null, fallbackUrl = null } = {}) {
  if (fallbackUrl && typeof fallbackUrl === "string" && fallbackUrl.trim()) {
    const resolved = resolveMediaUrl(fallbackUrl);
    if (resolved) return resolved;
  }
  const path = userId
    ? getAdminDocumentApiPath(userId, type)
    : getMyDocumentApiPath(type);
  if (!path) return null;
  return resolveMediaUrl(`/api${path}`);
}

function isProtectedApiDocumentUrl(url) {
  const value = String(url || "");
  return /\/api\/(profiles\/me\/documents\/|admin\/users\/[^/]+\/documents\/)/i.test(
    value
  );
}

async function readBlobErrorMessage(data, fallback) {
  if (!(data instanceof Blob)) {
    return getApiErrorMessage({ response: { data } }, fallback);
  }

  try {
    const text = await data.text();
    if (!text) return fallback;
    try {
      const parsed = JSON.parse(text);
      return parsed.message || parsed.title || fallback;
    } catch {
      return text.slice(0, 200) || fallback;
    }
  } catch {
    return fallback;
  }
}

/**
 * Open a document in a new tab with Authorization.
 * Required for /api/profiles/me/documents/... style endpoints.
 */
export async function openAuthenticatedDocument(urlOrPath) {
  if (!urlOrPath) throw new Error("Document is not available.");

  let requestPath = String(urlOrPath).trim();

  if (/^https?:\/\//i.test(requestPath)) {
    try {
      const parsed = new URL(requestPath);
      if (parsed.pathname.startsWith("/api/")) {
        // axios baseURL already ends with /api → path must be after /api
        requestPath = `${parsed.pathname.slice(4)}${parsed.search}`;
      } else if (shouldUseAuthenticatedOpen(requestPath)) {
        const idx = parsed.pathname.indexOf("/api/");
        requestPath =
          idx >= 0
            ? `${parsed.pathname.slice(idx + 4)}${parsed.search}`
            : parsed.pathname;
      } else {
        window.open(requestPath, "_blank", "noopener,noreferrer");
        return;
      }
    } catch {
      window.open(requestPath, "_blank", "noopener,noreferrer");
      return;
    }
  } else if (requestPath.startsWith("/api/")) {
    requestPath = requestPath.slice(4);
  }

  if (!requestPath.startsWith("/")) {
    requestPath = `/${requestPath}`;
  }

  let response;
  try {
    response = await API.get(requestPath, { responseType: "blob" });
  } catch (err) {
    const status = err?.response?.status;
    const fallback =
      status === 404
        ? "Document not found. It may not have been uploaded, or the file is missing on the server."
        : status === 403
          ? "You are not allowed to open this document."
          : "Unable to open document.";
    const message = await readBlobErrorMessage(err?.response?.data, fallback);
    throw new Error(message);
  }

  const blob = response.data;

  // ASP.NET sometimes returns JSON error body with 200-ish mishandling; detect JSON blobs.
  if (blob?.type && blob.type.includes("application/json")) {
    const message = await readBlobErrorMessage(blob, "Unable to open document.");
    throw new Error(message);
  }

  const contentType =
    response.headers?.["content-type"] ||
    response.headers?.["Content-Type"] ||
    blob?.type ||
    "application/pdf";

  const typedBlob =
    blob instanceof Blob && blob.type
      ? blob
      : new Blob([blob], { type: contentType });

  const objectUrl = URL.createObjectURL(typedBlob);
  const opened = window.open(objectUrl, "_blank", "noopener,noreferrer");
  if (!opened) {
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.target = "_blank";
    anchor.rel = "noreferrer";
    anchor.click();
  }
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
}

export function shouldUseAuthenticatedOpen(url) {
  return isProtectedApiDocumentUrl(url);
}
