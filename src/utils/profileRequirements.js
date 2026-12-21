/**
 * Role-based profile field / document / bank requirements.
 * Prefer backend `profileRequirements` when present; backend remains authoritative.
 */

function normalizeRole(role) {
  const value = String(role || "user").replace(/"/g, "").trim().toLowerCase();
  if (value === "entrepreneure") return "entrepreneur";
  if (value === "markerting") return "marketing";
  if (value === "courior") return "courier";
  return value;
}

function isAdminRole(role, isSuperAdmin = false) {
  return Boolean(isSuperAdmin) || normalizeRole(role) === "admin";
}

const BUSINESS_NTN_ROLES = new Set(["vendor", "courier", "marketing"]);

/** Roles that may manage payout bank details (not Admin / Entrepreneur). */
const BANK_ACCOUNT_ROLES = new Set(["vendor", "courier", "marketing", "mentor"]);

/** Legacy placeholder previously stored for Marketing / Courier. */
export const PLACEHOLDER_CNIC = "00000-0000000-0";

export function roleUsesPlaceholderCnic(role, profile = {}) {
  if (profile?.requiresCnicNumber === true || profile?.RequiresCnicNumber === true) {
    return false;
  }
  if (profile?.usesPlaceholderCnic === true || profile?.UsesPlaceholderCnic === true) {
    return true;
  }
  return false;
}

export function roleRequiresNtn(role, profile = {}) {
  if (profile?.requiresNtn === true || profile?.ntnRequired === true) return true;
  if (profile?.requiresNtn === false || profile?.ntnRequired === false) return false;

  const required =
    profile?.profileRequirements?.requiredFields ?? profile?.requiredFields ?? [];
  if (Array.isArray(required) && required.some((f) => /ntn/i.test(String(f)))) {
    return true;
  }

  return BUSINESS_NTN_ROLES.has(normalizeRole(role ?? profile?.role));
}

export function roleShowsIdentityDocuments(role, profile = {}, isSuperAdmin = false) {
  if (isAdminRole(role ?? profile?.role, isSuperAdmin)) return false;
  if (profile?.requiresIdentityDocuments === false) return false;
  if (roleUsesPlaceholderCnic(role, profile)) return false;
  return true;
}

/** CNIC number textbox for every non-admin role, including Marketing and Courier. */
export function roleShowsCnicNumber(role, profile = {}, isSuperAdmin = false) {
  if (isAdminRole(role ?? profile?.role, isSuperAdmin)) return false;
  if (roleUsesPlaceholderCnic(role, profile)) return false;
  return true;
}

/** CNIC front/back PDF uploads for every non-admin role. */
export function roleShowsCnicDocuments(role, profile = {}, isSuperAdmin = false) {
  return roleShowsIdentityDocuments(role, profile, isSuperAdmin);
}

export function roleAllowsBankAccount(role, profile = {}, isSuperAdmin = false) {
  if (isAdminRole(role ?? profile?.role, isSuperAdmin)) return false;
  if (profile?.allowsBankAccount === true || profile?.canEditBankAccount === true) {
    return true;
  }
  if (profile?.allowsBankAccount === false || profile?.canEditBankAccount === false) {
    return false;
  }
  const normalized = normalizeRole(role ?? profile?.role);
  if (normalized === "entrepreneur") return false;
  return BANK_ACCOUNT_ROLES.has(normalized);
}

/** Map API / PascalCase requirement names onto form field keys. */
const FIELD_KEY_ALIASES = {
  firstname: "firstName",
  first_name: "firstName",
  lastname: "lastName",
  last_name: "lastName",
  middlename: "middleName",
  middle_name: "middleName",
  username: "username",
  userName: "username",
  email: "email",
  phone: "phone",
  phonenumber: "phone",
  phone_number: "phone",
  address: "address",
  cnic: "cnic",
  cnicnumber: "cnic",
  bio: "bio",
  headline: "headline",
  domain: "domain",
  category: "category",
  ntn: "ntnNumber",
  ntnnumber: "ntnNumber",
  ntn_number: "ntnNumber",
};

const DOCUMENT_KEY_ALIASES = {
  profilepicture: "profilePicture",
  profile_picture: "profilePicture",
  profileimage: "profilePicture",
  avatar: "profilePicture",
  cnicfront: "cnicFront",
  cnic_front: "cnicFront",
  "cnic-front": "cnicFront",
  cnicback: "cnicBack",
  cnic_back: "cnicBack",
  "cnic-back": "cnicBack",
  ntn: "ntn",
  ntndocument: "ntn",
  ntn_document: "ntn",
};

const KNOWN_FORM_FIELDS = new Set(Object.values(FIELD_KEY_ALIASES));

export function normalizeRequirementFieldKey(raw) {
  const text = String(raw || "").trim();
  if (!text) return "";
  if (KNOWN_FORM_FIELDS.has(text)) return text;
  const lower = text.toLowerCase().replace(/\s+/g, "");
  return FIELD_KEY_ALIASES[lower] || FIELD_KEY_ALIASES[text] || "";
}

export function normalizeRequirementDocumentKey(raw) {
  const text = String(raw || "").trim();
  if (!text) return "";
  const lower = text.toLowerCase().replace(/\s+/g, "");
  return DOCUMENT_KEY_ALIASES[lower] || DOCUMENT_KEY_ALIASES[text] || "";
}

/** Document keys required for profile completion (non-admin). */
export function getRequiredDocuments(role, profile = {}, isSuperAdmin = false) {
  if (isAdminRole(role ?? profile?.role, isSuperAdmin)) return [];

  const skipCnicDocs = roleUsesPlaceholderCnic(role, profile);
  const dropCnic = (docs) =>
    skipCnicDocs ? docs.filter((d) => d !== "cnicFront" && d !== "cnicBack") : docs;

  const fromBackend =
    profile?.profileRequirements?.requiredDocuments ??
    profile?.requiredDocuments ??
    profile?.RequiredDocuments;
  if (Array.isArray(fromBackend) && fromBackend.length > 0) {
    const mapped = fromBackend
      .map((d) => normalizeRequirementDocumentKey(d))
      .filter(Boolean);
    // Backend may list NTN as a field name inside documents — keep only real docs.
    return [...new Set(dropCnic(mapped.filter((d) => d !== "ntnNumber")))];
  }

  // Also accept legacy payloads that listed documents inside requiredFields.
  const legacyFields =
    profile?.profileRequirements?.requiredFields ?? profile?.requiredFields;
  if (Array.isArray(legacyFields) && legacyFields.length > 0) {
    const mappedDocs = legacyFields
      .map((f) => normalizeRequirementDocumentKey(f))
      .filter((d) => d === "profilePicture" || d === "cnicFront" || d === "cnicBack");
    if (mappedDocs.length > 0) return [...new Set(dropCnic(mappedDocs))];
  }

  return dropCnic(["profilePicture", "cnicFront", "cnicBack"]);
}

/** Mandatory text field keys for completion (frontend soft check). */
export function getMandatoryProfileFields(role, profile = {}, isSuperAdmin = false) {
  if (isAdminRole(role ?? profile?.role, isSuperAdmin)) {
    return ["bio"];
  }

  // Always keep identity basics + merge backend text requirements (Ntn/Domain/Category).
  const fields = ["firstName", "lastName", "email", "phone", "address"];
  if (!roleUsesPlaceholderCnic(role, profile)) {
    fields.push("cnic");
  }
  if (roleRequiresNtn(role, profile)) fields.push("ntnNumber");

  const requiresVendorService =
    profile?.requiresVendorServiceFields === true ||
    profile?.profileRequirements?.requiresVendorServiceFields === true ||
    normalizeRole(role ?? profile?.role) === "vendor";
  if (requiresVendorService) {
    fields.push("domain", "category");
  }

  const fromBackend =
    profile?.profileRequirements?.requiredFields ?? profile?.requiredFields;
  if (Array.isArray(fromBackend) && fromBackend.length > 0) {
    for (const raw of fromBackend) {
      const key = normalizeRequirementFieldKey(raw);
      if (
        key &&
        KNOWN_FORM_FIELDS.has(key) &&
        !["profilePicture", "cnicFront", "cnicBack", "ntn"].includes(key)
      ) {
        fields.push(key);
      }
    }
  }

  return [...new Set(fields)];
}

export function hasProfilePicture(profile = {}) {
  return Boolean(
    profile?.hasProfilePicture === true ||
      profile?.HasProfilePicture === true ||
      profile?.profilePictureUploaded === true ||
      profile?.profileImageUrl ||
      profile?.avatarUrl ||
      profile?.profilePictureUrl ||
      profile?.ProfileImageUrl ||
      profile?.AvatarUrl ||
      profile?.ProfilePictureUrl
  );
}

export function hasCnicFront(profile = {}) {
  return Boolean(
    profile?.hasCnicFront === true ||
      profile?.HasCnicFront === true ||
      profile?.hasCnicFrontUploaded === true ||
      profile?.cnicFrontUploaded === true ||
      profile?.cnicFrontUrl ||
      (typeof profile?.cnicFront === "string" && profile.cnicFront.trim()) ||
      profile?.cnicFront === true
  );
}

export function hasCnicBack(profile = {}) {
  return Boolean(
    profile?.hasCnicBack === true ||
      profile?.HasCnicBack === true ||
      profile?.hasCnicBackUploaded === true ||
      profile?.cnicBackUploaded === true ||
      profile?.cnicBackUrl ||
      (typeof profile?.cnicBack === "string" && profile.cnicBack.trim()) ||
      profile?.cnicBack === true
  );
}

export function isProfileFormComplete(form, role, profile = {}, isSuperAdmin = false) {
  if (isAdminRole(role ?? profile?.role, isSuperAdmin)) return true;

  const required = getMandatoryProfileFields(role, profile, isSuperAdmin);
  const fieldsOk = required.every((key) => {
    const value = form?.[key] ?? profile?.[key];
    return String(value ?? "").trim().length > 0;
  });
  if (!fieldsOk) return false;

  const docs = getRequiredDocuments(role, profile, isSuperAdmin);
  if (docs.includes("profilePicture") && !hasProfilePicture(profile)) return false;
  if (docs.includes("cnicFront") && !hasCnicFront(profile)) return false;
  if (docs.includes("cnicBack") && !hasCnicBack(profile)) return false;
  return true;
}

export function readProfileCompletionFlag(source = {}) {
  // Explicit completion wins — never keep users gated after backend says complete.
  if (
    source.isProfileComplete === true ||
    source.IsProfileComplete === true ||
    source.profileCompleted === true ||
    source.ProfileCompleted === true
  ) {
    return false;
  }

  if (
    source.profileCompletionRequired === false ||
    source.ProfileCompletionRequired === false ||
    source.requiresProfileCompletion === false ||
    source.RequiresProfileCompletion === false
  ) {
    return false;
  }

  if (
    source.profileCompletionRequired === true ||
    source.ProfileCompletionRequired === true ||
    source.requiresProfileCompletion === true ||
    source.RequiresProfileCompletion === true
  ) {
    return true;
  }

  if (source.isProfileComplete === false || source.IsProfileComplete === false) {
    return true;
  }

  return false;
}

/** Soft client-side NTN shape check (backend authoritative). */
export function validateNtnFormat(value) {
  const text = String(value ?? "").trim().replace(/\s+/g, "");
  if (!text) return "NTN number is required.";
  const digits = text.replace(/\D/g, "");
  // Match backend: #######-#, 9 digits, or 13 digits (CNIC-linked).
  if (/^\d{7}-\d$/.test(text) || digits.length === 8 || digits.length === 9 || digits.length === 13) {
    return "";
  }
  return "Enter a valid NTN (e.g. 1234567-8, 9 digits, or 13 digits).";
}

export function isPdfFile(file) {
  if (!file) return false;
  const type = String(file.type || "").toLowerCase();
  const name = String(file.name || "").toLowerCase();
  return type === "application/pdf" || name.endsWith(".pdf");
}

export function isImageFile(file) {
  if (!file) return false;
  const type = String(file.type || "").toLowerCase();
  if (type.startsWith("image/")) return true;
  // Some browsers omit MIME; accept common image extensions.
  const name = String(file.name || "").toLowerCase();
  return /\.(jpe?g|jfif|png|gif|bmp|webp|svg|ico|tiff?|heic|heif|avif|apng)$/i.test(
    name
  );
}
