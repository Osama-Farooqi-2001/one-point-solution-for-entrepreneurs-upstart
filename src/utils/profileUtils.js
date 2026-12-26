import {
  isEffectivelyVerified,
  resolveVerificationStatus,
} from "./verificationStatus";
import { readProfileCompletionFlag } from "./profileRequirements";

/** Admin-approved verification from backend VerificationStatus / flags. */
export function isUserVerified(user) {
  return isEffectivelyVerified(user);
}

const configuredApiHost = import.meta.env.VITE_API_URL
  ? String(import.meta.env.VITE_API_URL).replace(/\/$/, "")
  : "";

/** Dev default matches Vite proxy target when VITE_API_URL is unset. */
const apiHost =
  configuredApiHost ||
  (import.meta.env.DEV ? "http://localhost:5185" : "");

function isBackendMediaPath(pathname = "") {
  return (
    pathname.startsWith("/uploads/") ||
    pathname.startsWith("/media/") ||
    pathname.startsWith("/files/")
  );
}

/**
 * Turn relative API media paths into usable URLs.
 * Absolute http://upstartsolution.runasp.net/uploads/... links are rewritten to
 * same-origin /uploads/... so HTTPS Vercel can proxy them (mixed content safe).
 */
export function resolveMediaUrl(url) {
  if (!url || typeof url !== "string") return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("data:") || trimmed.startsWith("blob:")) {
    return trimmed;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const absolute = new URL(trimmed);
      if (isBackendMediaPath(absolute.pathname)) {
        return `${absolute.pathname}${absolute.search || ""}`;
      }
    } catch {
      /* keep original */
    }
    return trimmed;
  }
  // Frontend public assets stay on the app origin (e.g. /images/upstart-logo.png).
  if (trimmed.startsWith("/images/")) {
    return trimmed;
  }
  // Uploaded media: keep same-origin paths so Vite / Vercel proxies can serve them.
  if (isBackendMediaPath(trimmed)) {
    return trimmed;
  }
  // Absolute path on API host (e.g. /api/files/x.jpg)
  if (trimmed.startsWith("/")) {
    return apiHost ? `${apiHost}${trimmed}` : trimmed;
  }
  // Relative storage key (e.g. uploads/avatars/x.jpg)
  const normalized = trimmed.replace(/^\.\//, "");
  const asPath = normalized.startsWith("/") ? normalized : `/${normalized}`;
  if (isBackendMediaPath(asPath)) {
    return asPath;
  }
  if (apiHost) {
    return `${apiHost}/${normalized}`;
  }
  return asPath;
}

function firstMediaUrl(...candidates) {
  for (const value of candidates) {
    if (typeof value === "string" && value.trim()) {
      const resolved = resolveMediaUrl(value);
      if (resolved) return resolved;
    }
    if (value && typeof value === "object") {
      const nested =
        value.url ?? value.documentUrl ?? value.fileUrl ?? value.path ?? value.uri;
      if (typeof nested === "string" && nested.trim()) {
        const resolved = resolveMediaUrl(nested);
        if (resolved) return resolved;
      }
    }
  }
  return null;
}

function findDocumentUrl(dto = {}, matchers = []) {
  const lists = [
    dto.documents,
    dto.Documents,
    dto.identityDocuments,
    dto.files,
  ].filter(Array.isArray);

  for (const list of lists) {
    for (const doc of list) {
      const type = String(
        doc?.documentType ?? doc?.type ?? doc?.name ?? doc?.side ?? ""
      )
        .trim()
        .toLowerCase()
        .replace(/[\s_]+/g, "-");
      if (matchers.some((m) => type.includes(m))) {
        const url = firstMediaUrl(
          doc?.url,
          doc?.documentUrl,
          doc?.fileUrl,
          doc?.path,
          doc
        );
        if (url) return url;
      }
    }
  }
  return null;
}

export function resolveBannerUrl(dto = {}) {
  return (
    firstMediaUrl(
      dto.bannerImageUrl,
      dto.BannerImageUrl,
      dto.bannerUrl,
      dto.BannerUrl,
      dto.coverImageUrl,
      dto.CoverImageUrl
    ) || findDocumentUrl(dto, ["banner"])
  );
}

/** Short display for GUID user ids (read-only in profile). */
export function formatUserId(userId) {
  if (!userId) return "—";
  const s = String(userId);
  if (s.length <= 12) return s;
  return `${s.slice(0, 8)}…${s.slice(-4)}`;
}

function documentApiUrl(type, ownerUserId = null) {
  if (ownerUserId && String(ownerUserId) !== "me") {
    return resolveMediaUrl(
      `/api/admin/users/${encodeURIComponent(ownerUserId)}/documents/${type}`
    );
  }
  return resolveMediaUrl(`/api/profiles/me/documents/${type}`);
}

/**
 * @param {object} raw
 * @param {{ documentOwnerId?: string|null }} [options]
 *   When mapping another user's profile for admin, pass their userId so
 *   document links use /admin/users/{id}/documents/... instead of /me.
 */
export function mapMyProfile(raw = {}, options = {}) {
  // ASP.NET often wraps the DTO or returns PascalCase property names.
  const dto =
    raw?.profile ??
    raw?.Profile ??
    raw?.data?.profile ??
    raw?.data ??
    raw ??
    {};

  const userId =
    dto.userId ?? dto.UserId ?? dto.id ?? dto.Id ?? raw?.userId ?? raw?.UserId ?? null;
  // Default to current user (/me). Admin profile mapping should pass the target userId.
  const documentOwnerId = options.documentOwnerId ?? "me";
  const firstName = dto.firstName ?? dto.FirstName ?? dto.first_name ?? "";
  const middleName = dto.middleName ?? dto.MiddleName ?? dto.middle_name ?? "";
  const lastName = dto.lastName ?? dto.LastName ?? dto.last_name ?? "";
  const fullName =
    [firstName, middleName, lastName].filter(Boolean).join(" ").trim() ||
    dto.fullName ||
    dto.FullName ||
    "";
  const username = dto.userName ?? dto.UserName ?? dto.username ?? dto.Username ?? "";
  const displayName =
    dto.displayName ??
    dto.DisplayName ??
    (fullName || username || "User");
  const completionRequired = readProfileCompletionFlag(dto);

  return {
    ...dto,
    userId,
    id: userId,
    firstName,
    middleName,
    lastName,
    email: dto.email ?? dto.Email ?? "",
    username,
    displayName,
    phone:
      dto.phone ??
      dto.Phone ??
      dto.phoneNumber ??
      dto.PhoneNumber ??
      "",
    address:
      dto.address ??
      dto.Address ??
      dto.fullAddress ??
      dto.FullAddress ??
      dto.streetAddress ??
      "",
    cnic:
      dto.cnic ??
      dto.Cnic ??
      dto.cnicNumber ??
      dto.CnicNumber ??
      dto.CNIC ??
      "",
    ntnNumber: dto.ntnNumber ?? dto.NtnNumber ?? dto.ntn ?? dto.Ntn ?? "",
    bio: dto.bio ?? dto.Bio ?? dto.about ?? dto.About ?? "",
    headline: dto.headline ?? dto.Headline ?? dto.tagline ?? dto.Tagline ?? "",
    domain: dto.domain ?? dto.Domain ?? "",
    category: dto.category ?? dto.Category ?? "",
    role: dto.role ?? dto.Role ?? dto.roleName ?? dto.RoleName ?? "",
    profileImageUrl: firstMediaUrl(
      dto.profileImageUrl,
      dto.ProfileImageUrl,
      dto.avatarUrl,
      dto.AvatarUrl,
      dto.profilePictureUrl,
      dto.ProfilePictureUrl,
      dto.photoUrl,
      dto.PhotoUrl,
      dto.imageUrl,
      dto.ImageUrl,
      dto.profilePhoto,
      dto.ProfilePhoto,
      dto.profilePicture,
      dto.ProfilePicture
    ),
    bannerImageUrl: resolveBannerUrl(dto),
    cnicFrontUrl: (() => {
      const fromDto =
        firstMediaUrl(
          dto.cnicFrontUrl,
          dto.CnicFrontUrl,
          dto.cnicFront,
          dto.CnicFront,
          dto.cnicFrontDocumentUrl,
          dto.cnicDocumentUrl,
          dto.CnicDocumentUrl
        ) || findDocumentUrl(dto, ["cnic-front", "cnicfront", "front"]);
      const uploaded = Boolean(
        dto.hasCnicFront ??
          dto.HasCnicFront ??
          dto.cnicFrontUploaded ??
          dto.isCnicFrontUploaded ??
          dto.hasCnicFrontUploaded ??
          fromDto
      );
      // Prefer authenticated document API URL so View works with Bearer.
      if (uploaded) return documentApiUrl("cnic-front", documentOwnerId);
      return fromDto;
    })(),
    cnicBackUrl: (() => {
      const fromDto =
        firstMediaUrl(
          dto.cnicBackUrl,
          dto.CnicBackUrl,
          dto.cnicBack,
          dto.CnicBack,
          dto.cnicBackDocumentUrl,
          dto.CnicBackDocumentUrl
        ) || findDocumentUrl(dto, ["cnic-back", "cnicback", "back"]);
      const uploaded = Boolean(
        dto.hasCnicBack ??
          dto.HasCnicBack ??
          dto.cnicBackUploaded ??
          dto.isCnicBackUploaded ??
          dto.hasCnicBackUploaded ??
          fromDto
      );
      if (uploaded) return documentApiUrl("cnic-back", documentOwnerId);
      return fromDto;
    })(),
    ntnDocumentUrl: (() => {
      const fromDto =
        firstMediaUrl(dto.ntnDocumentUrl, dto.NtnDocumentUrl, dto.ntnUrl) ||
        findDocumentUrl(dto, ["ntn"]);
      const uploaded = Boolean(
        dto.hasNtnDocument ??
          dto.HasNtnDocument ??
          dto.ntnUploaded ??
          dto.hasNtnDocumentUploaded ??
          fromDto
      );
      if (uploaded) return documentApiUrl("ntn", documentOwnerId);
      return fromDto;
    })(),
    isVerified: isEffectivelyVerified(dto),
    isRejected: resolveVerificationStatus(dto) === "Rejected",
    verificationStatus: resolveVerificationStatus(dto),
    // Workflow status from PLATFORM_USER_PROFILES (Pending / Submitted / Verified / Rejected).
    profileWorkflowStatus:
      dto.profileWorkflowStatus ??
      dto.ProfileWorkflowStatus ??
      dto.verificationWorkflowStatus ??
      null,
    rejectionReason:
      dto.rejectionReason ??
      dto.RejectionReason ??
      dto.lastRejectionReason ??
      dto.rejectReason ??
      null,
    verifiedDate: dto.verifiedDate ?? dto.verifiedAt ?? dto.VerifiedDate ?? null,
    verifiedBy: dto.verifiedBy ?? dto.verifiedByName ?? dto.VerifiedBy ?? null,
    isProfileComplete: Boolean(
      dto.isProfileComplete ?? dto.IsProfileComplete ?? dto.profileCompleted ?? dto.ProfileCompleted
    ),
    profileCompleted: Boolean(
      dto.profileCompleted ?? dto.ProfileCompleted ?? dto.isProfileComplete ?? dto.IsProfileComplete
    ),
    profileCompletionRequired: completionRequired,
    requiresProfileCompletion: completionRequired,
    hasProfilePicture: Boolean(
      dto.hasProfilePicture ??
        dto.HasProfilePicture ??
        firstMediaUrl(
          dto.profileImageUrl,
          dto.ProfileImageUrl,
          dto.avatarUrl,
          dto.AvatarUrl
        )
    ),
    hasCnicFrontUploaded: Boolean(
      dto.hasCnicFront ??
        dto.HasCnicFront ??
        dto.cnicFrontUploaded ??
        dto.isCnicFrontUploaded ??
        dto.hasCnicFrontUploaded ??
        firstMediaUrl(
          dto.cnicFrontUrl,
          dto.CnicFrontUrl,
          dto.cnicFrontDocumentUrl,
          dto.cnicDocumentUrl
        )
    ),
    hasCnicBackUploaded: Boolean(
      dto.hasCnicBack ??
        dto.HasCnicBack ??
        dto.cnicBackUploaded ??
        dto.isCnicBackUploaded ??
        dto.hasCnicBackUploaded ??
        firstMediaUrl(
          dto.cnicBackUrl,
          dto.CnicBackUrl,
          dto.cnicBackDocumentUrl
        )
    ),
    requiresNtn: dto.requiresNtn ?? dto.RequiresNtn ?? dto.ntnRequired,
    requiresVendorServiceFields:
      dto.requiresVendorServiceFields ??
      dto.RequiresVendorServiceFields ??
      dto.profileRequirements?.requiresVendorServiceFields,
    profileRequirements: dto.profileRequirements ?? dto.ProfileRequirements ?? null,
    requiredFields: dto.requiredFields ?? dto.RequiredFields ?? null,
    requiredDocuments: dto.requiredDocuments ?? dto.RequiredDocuments ?? null,
    missingFields: dto.missingFields ?? dto.MissingFields ?? null,
  };
}

export function buildProfileUpdatePayload(form) {
  const firstName = form.firstName?.trim() ?? "";
  const middleName = form.middleName?.trim() ?? "";
  const lastName = form.lastName?.trim() ?? "";
  const displayName = [firstName, middleName, lastName].filter(Boolean).join(" ").trim();

  return {
    firstName,
    middleName: middleName || null,
    lastName,
    email: form.email?.trim(),
    phone: form.phone?.trim(),
    address: form.address?.trim(),
    cnic: form.cnic?.trim(),
    userName: form.username?.trim() || undefined,
    displayName: displayName || undefined,
    bio: form.bio?.trim(),
    headline: form.headline?.trim(),
    tagline: form.headline?.trim(),
    domain: form.domain?.trim(),
    category: form.category?.trim(),
    ntnNumber: form.ntnNumber?.trim(),
    about: form.bio?.trim(),
  };
}
