import API from "./api";
import { normalizeApiRole, normalizeList } from "./apiUtils";
import { mapMyProfile, resolveBannerUrl, resolveMediaUrl } from "../utils/profileUtils";
import { resolveVerificationStatus } from "../utils/verificationStatus";
import { getApiErrorMessage } from "./authApi";

export async function fetchMyProfile() {
  const response = await API.get("/profiles/me");
  return mapMyProfile(response.data?.profile ?? response.data?.Profile ?? response.data);
}

export async function updateMyProfile(payload) {
  const response = await API.put("/profiles/me", payload);
  return mapMyProfile(response.data?.profile ?? response.data?.Profile ?? response.data);
}

function appendFile(formData, field, file) {
  const name = file?.name || "profile.jpg";
  formData.append(field, file, name);
  return formData;
}

function shouldRetryUpload(err) {
  const status = err?.response?.status;
  // Retry missing routes and common binder mismatches (wrong field name).
  return (
    !status ||
    status === 404 ||
    status === 405 ||
    status === 415 ||
    status === 400
  );
}

/** Upload profile picture (tries common ASP.NET route + IFormFile names). */
export async function uploadProfilePicture(file) {
  if (!file) {
    throw new Error("Please choose a profile picture to upload.");
  }

  const attempts = [
    { path: "/profiles/me/profile-image", field: "file" },
    { path: "/profiles/me/profile-image", field: "File" },
    { path: "/profiles/me/profile-image", field: "image" },
    { path: "/profiles/me/profile-image", field: "ProfileImage" },
    { path: "/profiles/me/avatar", field: "file" },
    { path: "/profiles/me/avatar", field: "File" },
    { path: "/profiles/me/profile-picture", field: "file" },
    { path: "/profiles/me/profile-picture", field: "File" },
    { path: "/profiles/me/photo", field: "file" },
    {
      path: "/profiles/me/documents",
      field: "file",
      extra: { documentType: "profilePicture", DocumentType: "ProfilePicture" },
    },
    {
      path: "/profiles/me/documents",
      field: "File",
      extra: { DocumentType: "ProfilePicture" },
    },
  ];

  let lastError = null;
  for (const { path, field, extra } of attempts) {
    const formData = new FormData();
    appendFile(formData, field, file);
    if (extra) {
      Object.entries(extra).forEach(([key, value]) => {
        formData.append(key, value);
      });
    }
    try {
      const response = await postMultipart(path, formData);
      return mapMyProfile(
        response.data?.profile ?? response.data?.Profile ?? response.data
      );
    } catch (err) {
      lastError = err;
      const status = err?.response?.status;
      // Auth / size / forbidden should stop immediately.
      if (status === 401 || status === 403 || status === 413) throw err;
      if (!shouldRetryUpload(err)) throw err;
    }
  }
  throw Object.assign(
    new Error(
      getApiErrorMessage(
        lastError,
        "Profile picture upload failed. Please try any image file under 5 MB."
      )
    ),
    { response: lastError?.response, status: lastError?.response?.status }
  );
}

/** Upload banner image (cover photo for public profile). */
export async function uploadBannerImage(file) {
  if (!file) {
    throw new Error("Please choose a banner image to upload.");
  }

  const attempts = [
    { path: "/profiles/me/banner-image", field: "file" },
    { path: "/profiles/me/banner-image", field: "File" },
    { path: "/profiles/me/banner", field: "file" },
    { path: "/profiles/me/banner", field: "File" },
    { path: "/profiles/me/cover-image", field: "file" },
    { path: "/profiles/me/cover-image", field: "File" },
    {
      path: "/profiles/me/documents",
      field: "file",
      extra: { documentType: "banner", DocumentType: "Banner" },
    },
    {
      path: "/profiles/me/documents",
      field: "File",
      extra: { DocumentType: "Banner" },
    },
  ];

  let lastError = null;
  let uploaded = null;
  for (const { path, field, extra } of attempts) {
    const formData = new FormData();
    appendFile(formData, field, file);
    if (extra) {
      Object.entries(extra).forEach(([key, value]) => {
        formData.append(key, value);
      });
    }
    try {
      const response = await postMultipart(path, formData);
      uploaded = mapMyProfile(
        response.data?.profile ?? response.data?.Profile ?? response.data
      );
      break;
    } catch (err) {
      lastError = err;
      const status = err?.response?.status;
      if (status === 401 || status === 403 || status === 413) throw err;
      if (!shouldRetryUpload(err)) throw err;
    }
  }

  if (uploaded) {
    // The generic documents route can return 200 without storing a banner.
    const saved = uploaded.bannerImageUrl ? uploaded : await fetchMyProfile();
    if (saved.bannerImageUrl) return saved;
    throw new Error("The server did not save the banner. Please try again later.");
  }

  throw Object.assign(
    new Error(
      getApiErrorMessage(
        lastError,
        "Banner image upload failed. Please try any image file under 5 MB."
      )
    ),
    { response: lastError?.response, status: lastError?.response?.status }
  );
}

export async function fetchPublicProfile(userId) {
  const response = await API.get(`/profiles/${userId}`);
  return response.data;
}

/** Multipart posts — browser sets multipart boundary (api interceptor strips JSON Content-Type). */
function postMultipart(path, formData) {
  return API.post(path, formData);
}

function makeFormData(entries) {
  const formData = new FormData();
  Object.entries(entries).forEach(([key, value]) => {
    if (value !== undefined && value !== null) formData.append(key, value);
  });
  return formData;
}

export async function uploadCnic(file, side = "front") {
  const normalized = String(side || "front").toLowerCase() === "back" ? "back" : "front";
  const documentType = normalized === "back" ? "cnic-back" : "cnic-front";
  const pascalType = normalized === "back" ? "CnicBack" : "CnicFront";

  // Backend serves files at GET /api/profiles/me/documents/cnic-front|cnic-back
  // Prefer matching POST routes first.
  const attempts = [
    () =>
      postMultipart(
        `/profiles/me/documents/${documentType}`,
        makeFormData({ file, File: file, documentType, DocumentType: pascalType })
      ),
    () =>
      postMultipart(
        `/profiles/me/documents/${documentType}`,
        makeFormData({ file })
      ),
    () =>
      postMultipart(
        `/profiles/me/documents/${documentType}`,
        makeFormData({ File: file })
      ),
    () =>
      postMultipart(
        `/profiles/me/cnic/${normalized}`,
        makeFormData({ file, side: normalized })
      ),
    () =>
      postMultipart(
        `/profiles/me/cnic-${normalized}`,
        makeFormData({ file, side: normalized, documentType })
      ),
    () =>
      postMultipart(
        `/profiles/me/${documentType}`,
        makeFormData({ file, documentType })
      ),
    () =>
      postMultipart(
        "/profiles/me/cnic",
        makeFormData({ file, side: normalized, Side: normalized, documentType })
      ),
    () =>
      postMultipart(
        "/profiles/me/documents",
        makeFormData({ file, documentType, DocumentType: documentType, side: normalized })
      ),
    () =>
      postMultipart(
        "/profiles/me/documents",
        makeFormData({ file, documentType: pascalType, DocumentType: pascalType })
      ),
    () =>
      postMultipart(
        "/profiles/me/documents",
        makeFormData({ File: file, DocumentType: pascalType })
      ),
  ];

  let lastError = null;
  for (const attempt of attempts) {
    try {
      const response = await attempt();
      const mapped = mapMyProfile(response.data?.profile ?? response.data);
      // Ensure view URL points at the authenticated document endpoint.
      if (documentType === "cnic-front" && !mapped.cnicFrontUrl) {
        mapped.cnicFrontUrl = resolveMediaUrl(`/api/profiles/me/documents/cnic-front`);
        mapped.hasCnicFrontUploaded = true;
      }
      if (documentType === "cnic-back" && !mapped.cnicBackUrl) {
        mapped.cnicBackUrl = resolveMediaUrl(`/api/profiles/me/documents/cnic-back`);
        mapped.hasCnicBackUploaded = true;
      }
      return mapped;
    } catch (err) {
      lastError = err;
      const status = err?.response?.status;
      // Retry missing routes and binder mismatches; stop on auth/size errors.
      if (status === 401 || status === 403 || status === 413) throw err;
      if (status && status !== 404 && status !== 405 && status !== 400 && status !== 415) {
        throw err;
      }
    }
  }
  throw lastError ?? new Error("CNIC upload is not available.");
}

/** Document upload — supports cnic / cnic-front / cnic-back / ntn */
export async function uploadProfileDocument(file, documentType) {
  const type = String(documentType).toLowerCase();
  if (type === "cnic" || type === "cnic-front") {
    return uploadCnic(file, "front");
  }
  if (type === "cnic-back" || type === "cnicback") {
    return uploadCnic(file, "back");
  }

  const normalizedType = type === "ntn" || type.includes("ntn") ? "ntn" : type;
  const attempts = [
    () =>
      postMultipart(
        `/profiles/me/documents/${normalizedType}`,
        makeFormData({ file, File: file })
      ),
    () =>
      postMultipart(
        `/profiles/me/${normalizedType}`,
        makeFormData({ file, File: file })
      ),
    () =>
      postMultipart(
        `/profiles/me/documents?type=${encodeURIComponent(normalizedType)}`,
        makeFormData({ file, File: file })
      ),
  ];

  let lastError = null;
  for (const attempt of attempts) {
    try {
      const response = await attempt();
      const payload = response.data?.profile ?? response.data ?? {};
      const mapped = mapMyProfile(payload);
      if (normalizedType === "ntn") {
        mapped.ntnDocumentUrl =
          mapped.ntnDocumentUrl ||
          resolveMediaUrl(
            payload.ntnDocumentUrl ||
              payload.documentUrl ||
              `/api/profiles/me/documents/ntn`
          );
        mapped.hasNtnDocument = true;
      }
      return mapped;
    } catch (err) {
      lastError = err;
      const status = err?.response?.status;
      if (status === 401 || status === 403 || status === 413) throw err;
      if (status && status !== 404 && status !== 405 && status !== 400 && status !== 415) {
        throw err;
      }
    }
  }
  throw lastError ?? new Error("Document upload is not available.");
}

/** Admin: fetch another user's profile (authorized). */
export async function fetchAdminUserProfile(userId) {
  const id = encodeURIComponent(userId);
  const attempts = [
    () => API.get(`/admin/users/${id}/profile`),
    () => API.get(`/admin/users/${id}`),
    () => API.get(`/profiles/${id}`),
  ];
  let lastError = null;
  for (const attempt of attempts) {
    try {
      const response = await attempt();
      return mapMyProfile(response.data?.profile ?? response.data, {
        documentOwnerId: userId,
      });
    } catch (err) {
      lastError = err;
      const status = err?.response?.status;
      if (status && status !== 404 && status !== 405) {
        throw Object.assign(
          new Error(getApiErrorMessage(err, "Unable to load user profile.")),
          { status, response: err.response }
        );
      }
    }
  }
  throw Object.assign(
    new Error(getApiErrorMessage(lastError, "Unable to load user profile.")),
    { status: lastError?.response?.status }
  );
}

/** Admin: update permitted fields on another user's profile. */
export async function updateAdminUserProfile(userId, payload) {
  const id = encodeURIComponent(userId);
  const attempts = [
    () => API.put(`/admin/users/${id}/profile`, payload),
    () => API.patch(`/admin/users/${id}`, payload),
  ];
  let lastError = null;
  for (const attempt of attempts) {
    try {
      const response = await attempt();
      return mapMyProfile(response.data?.profile ?? response.data);
    } catch (err) {
      lastError = err;
      const status = err?.response?.status;
      if (status && status !== 404 && status !== 405) {
        throw Object.assign(
          new Error(getApiErrorMessage(err, "Unable to save user profile.")),
          { status, response: err.response }
        );
      }
    }
  }
  throw Object.assign(
    new Error(getApiErrorMessage(lastError, "Unable to save user profile.")),
    { status: lastError?.response?.status }
  );
}

export async function submitProfileVerification() {
  const response = await API.post("/profiles/me/submit-verification");
  return response.data;
}

export async function fetchMyPricing() {
  const response = await API.get("/profiles/me/pricing");
  return normalizeList(response.data);
}

/**
 * Persist package plans (mentor / courier / marketing offerings).
 * @param {Array} items - Package tiers (mentors: 1–3 when publishing)
 * @param {{ savedAsDraft?: boolean }} [options]
 *   saved_asdraft = 1 bypasses strict publish validation on the server;
 *   saved_asdraft = 0 is used for Publish.
 */
export async function updateMyPricing(items, options = {}) {
  const savedAsDraft = Boolean(options.savedAsDraft);
  const payload = {
    items,
    saved_asdraft: savedAsDraft ? 1 : 0,
    savedAsDraft, // boolean — ASP.NET bool? binder; do not send 0/1 here
  };
  const response = await API.put("/profiles/me/pricing", payload);
  return response.data;
}

/** Remove profile picture (optional backend support). */
export async function removeProfilePicture() {
  const attempts = [
    () => API.delete("/profiles/me/profile-image"),
    () => API.delete("/profiles/me/avatar"),
    () => API.delete("/profiles/me/photo"),
  ];
  let lastError = null;
  for (const attempt of attempts) {
    try {
      const response = await attempt();
      return mapMyProfile(response.data?.profile ?? response.data ?? {});
    } catch (err) {
      lastError = err;
      const status = err?.response?.status;
      if (status && status !== 404 && status !== 405) {
        throw Object.assign(
          new Error(getApiErrorMessage(err, "Unable to remove profile picture.")),
          { status, response: err.response }
        );
      }
    }
  }
  throw Object.assign(
    new Error(getApiErrorMessage(lastError, "Remove profile picture is not available.")),
    { status: lastError?.response?.status }
  );
}

function mapBankAccount(dto = {}) {
  return {
    accountTitle: dto.accountTitle ?? dto.AccountTitle ?? "",
    bankName: dto.bankName ?? dto.BankName ?? "",
    accountNumber: dto.accountNumber ?? dto.AccountNumber ?? "",
    iban: dto.iban ?? dto.IBAN ?? dto.Iban ?? "",
    isLocked: Boolean(dto.isLocked ?? dto.IsLocked ?? dto.locked ?? false),
  };
}

export async function fetchBankAccount() {
  const attempts = [
    () => API.get("/profiles/me/bank-account"),
    () => API.get("/profiles/me/bank"),
  ];
  let lastError = null;
  for (const attempt of attempts) {
    try {
      const response = await attempt();
      return mapBankAccount(response.data?.bankAccount ?? response.data ?? {});
    } catch (err) {
      lastError = err;
      const status = err?.response?.status;
      if (status === 403 || status === 401) {
        throw Object.assign(new Error("Bank account details are not available for your role."), {
          status,
          response: err.response,
        });
      }
      if (status && status !== 404 && status !== 405) {
        throw Object.assign(
          new Error(getApiErrorMessage(err, "Unable to load bank account details.")),
          { status, response: err.response }
        );
      }
    }
  }
  // Soft empty when endpoint missing
  if (lastError?.response?.status === 404 || lastError?.response?.status === 405) {
    return mapBankAccount({});
  }
  throw lastError ?? new Error("Unable to load bank account details.");
}

export async function updateBankAccount(payload) {
  const body = {
    accountTitle: payload.accountTitle?.trim(),
    bankName: payload.bankName?.trim(),
    accountNumber: payload.accountNumber?.trim(),
    iban: payload.iban?.trim(),
  };
  const attempts = [
    () => API.put("/profiles/me/bank-account", body),
    () => API.put("/profiles/me/bank", body),
    () => API.post("/profiles/me/bank-account", body),
  ];
  let lastError = null;
  for (const attempt of attempts) {
    try {
      const response = await attempt();
      return mapBankAccount(response.data?.bankAccount ?? response.data ?? body);
    } catch (err) {
      lastError = err;
      const status = err?.response?.status;
      if (status && status !== 404 && status !== 405) {
        throw Object.assign(
          new Error(getApiErrorMessage(err, "Unable to save bank account details.")),
          { status, response: err.response }
        );
      }
    }
  }
  throw Object.assign(
    new Error(getApiErrorMessage(lastError, "Unable to save bank account details.")),
    { status: lastError?.response?.status }
  );
}

/** Public-safe profile mapping — never expose private identity fields. */
export function mapPublicProfile(dto = {}) {
  const firstName = dto.firstName ?? dto.FirstName ?? "";
  const middleName = dto.middleName ?? dto.MiddleName ?? "";
  const lastName = dto.lastName ?? dto.LastName ?? "";
  const fullName =
    [firstName, middleName, lastName].filter(Boolean).join(" ").trim() ||
    dto.displayName ||
    dto.fullName ||
    dto.username ||
    "Member";

  const packagesRaw = dto.packages ?? dto.Packages ?? dto.listings ?? [];
  const packages = (Array.isArray(packagesRaw) ? packagesRaw : []).map((p) => {
    const description =
      p.description ??
      p.Description ??
      (Array.isArray(p.features) ? p.features.filter(Boolean).join("\n") : "") ??
      "";
    return {
      id: p.id ?? p.Id ?? p.title ?? p.Title,
      title: p.title ?? p.Title ?? "Package",
      description,
      price: Number(p.price ?? p.Price ?? p.basePrice ?? 0) || 0,
      priceUnit: p.priceUnit ?? p.PriceUnit ?? "package",
      sessions: Number(p.sessions ?? p.Sessions ?? p.deliveryDays ?? p.DeliveryDays ?? 0) || 0,
    };
  });

  const minPrice =
    Number(dto.minPrice ?? dto.MinPrice ?? dto.hourlyRate ?? dto.HourlyRate ?? 0) ||
    (packages.length ? Math.min(...packages.map((p) => p.price).filter((n) => n > 0)) : 0) ||
    0;

  return {
    userId: dto.userId ?? dto.UserId ?? dto.id ?? dto.Id ?? null,
    fullName,
    displayName: fullName,
    role: normalizeApiRole(dto.role ?? dto.Role ?? dto.roleName ?? dto.RoleName ?? ""),
    bio: dto.bio ?? dto.about ?? "",
    headline: dto.headline ?? dto.tagline ?? "",
    profileImageUrl: resolveMediaUrl(
      dto.profileImageUrl ?? dto.avatarUrl ?? dto.profilePictureUrl ?? null
    ),
    bannerImageUrl: resolveBannerUrl(dto),
    isVerified: resolveVerificationStatus(dto) === "Verified",
    verificationStatus: resolveVerificationStatus(dto),
    averageRating: dto.averageRating ?? dto.rating,
    listings: dto.listings,
    pricing: dto.pricing,
    services: dto.services,
    packages,
    minPrice: minPrice > 0 ? minPrice : null,
    hourlyRate: minPrice > 0 ? minPrice : null,
    startingPrice: minPrice > 0 ? minPrice : null,
    packageName: packages[0]?.title ?? dto.packageName ?? null,
    connectionStatus: dto.connectionStatus ?? dto.ConnectionStatus ?? null,
  };
}

function mapPackageRows(raw) {
  const list = Array.isArray(raw) ? raw : [];
  return list
    .map((p) => ({
      id: p.id ?? p.Id ?? p.title ?? p.Title,
      title: p.title ?? p.Title ?? "Package",
      description: p.description ?? p.Description ?? "",
      price: Number(p.price ?? p.Price ?? p.basePrice ?? p.BasePrice ?? 0) || 0,
      priceUnit: p.priceUnit ?? p.PriceUnit ?? "package",
      sessions: Number(p.sessions ?? p.Sessions ?? p.deliveryDays ?? p.DeliveryDays ?? 0) || 0,
    }))
    .filter((p) => p.price > 0 && p.title);
}

/** Bookable packages for a mentor (by user id or username). */
export async function fetchMentorPackages(userIdOrName) {
  const key = String(userIdOrName || "").trim();
  if (!key) return [];
  try {
    const pkgRes = await API.get(`/profiles/${encodeURIComponent(key)}/packages`);
    const raw =
      pkgRes.data?.packages ??
      pkgRes.data?.items ??
      pkgRes.data?.Packages ??
      pkgRes.data?.Items ??
      [];
    const mapped = mapPackageRows(raw);
    if (mapped.length) return mapped;
  } catch {
    /* fall through */
  }
  try {
    const profile = await fetchPublicProfileSafe(key);
    return Array.isArray(profile?.packages) ? profile.packages.filter((p) => p.price > 0) : [];
  } catch {
    return [];
  }
}

export async function fetchPublicProfileSafe(userId) {
  const response = await API.get(`/profiles/${encodeURIComponent(userId)}`);
  const mapped = mapPublicProfile(response.data?.profile ?? response.data);
  // Always keep the route id so Connect has a stable targetUserId.
  if (!mapped.userId && userId) mapped.userId = userId;

  mapped.packages = mapPackageRows(mapped.packages);

  // If profile payload omitted packages, load the dedicated packages route.
  if (!mapped.packages?.length && userId) {
    try {
      const pkgRes = await API.get(
        `/profiles/${encodeURIComponent(userId)}/packages`
      );
      mapped.packages = mapPackageRows(
        pkgRes.data?.packages ??
          pkgRes.data?.items ??
          pkgRes.data?.Packages ??
          pkgRes.data?.Items ??
          []
      );
    } catch {
      /* keep empty packages */
    }
  }

  if (!mapped.minPrice && mapped.packages.length) {
    const prices = mapped.packages.map((p) => p.price).filter((n) => n > 0);
    mapped.minPrice = prices.length ? Math.min(...prices) : null;
  }

  return mapped;
}
