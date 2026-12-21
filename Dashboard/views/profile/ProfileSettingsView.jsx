import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import PageHeader from "../../components/common/PageHeader";
import { LoadingInline } from "../../../Constants/LoadingScreen";
import { useProfile } from "../../hooks/useProfile";
import { normalizeRole, isServiceProvider, isAdminRole } from "../../constants/roles";
import UserAvatar from "../../../src/components/ui/UserAvatar";
import VerificationStatusPanel from "../../../src/components/ui/VerificationStatusPanel";
import {
  getMandatoryProfileFields,
  getRequiredDocuments,
  hasCnicBack,
  hasCnicFront,
  hasProfilePicture,
  isImageFile,
  isPdfFile,
  isProfileFormComplete,
  roleRequiresNtn,
  roleShowsIdentityDocuments,
  roleShowsCnicNumber,
  roleUsesPlaceholderCnic,
  PLACEHOLDER_CNIC,
  validateNtnFormat,
  readProfileCompletionFlag,
} from "../../../src/utils/profileRequirements";
import {
  isProfileCompletionRequired,
  setProfileCompletionRequired,
  resolveHomeDashboardRoute,
  persistDashboardSession,
} from "../../../src/utils/authSession";
import { useDashboardNavigationContext } from "../../context/DashboardNavigationContext";
import { VIEW_KEYS } from "../../constants/views";
import { fetchDashboardMe } from "../../../src/api/dashboardApi";
import { getApiFieldErrors } from "../../../src/api/authApi";
import AuthenticatedDocumentLink from "../../../src/components/ui/AuthenticatedDocumentLink";
import AppIcon from "../../../src/components/ui/AppIcon";
import { buildDocumentViewUrl } from "../../../src/utils/documentAccess";
import {
  buildProfileFormDraftKey,
  clearSessionFormDraft,
  mergeFormWithDraft,
  readSessionFormDraft,
  writeSessionFormDraft,
} from "../../../src/utils/sessionFormDraft";

const inputClass =
  "w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_PDF_BYTES = 10 * 1024 * 1024;

/** Six platform domains with six relevant categories each. */
const PROFILE_DOMAINS = [
  "Technology",
  "Business & Finance",
  "Marketing & Branding",
  "Retail & Wholesale",
  "Logistics & Delivery",
  "Manufacturing & Production",
];

const PROFILE_CATEGORIES_BY_DOMAIN = {
  Technology: [
    "Software & SaaS",
    "IT Services",
    "E-commerce Tech",
    "Mobile Apps",
    "Cybersecurity",
    "Data & Analytics",
  ],
  "Business & Finance": [
    "Accounting",
    "Investment Advisory",
    "Business Strategy",
    "Legal Compliance",
    "Fundraising",
    "Financial Planning",
  ],
  "Marketing & Branding": [
    "Social Media",
    "SEO & Content",
    "Paid Advertising",
    "Brand Design",
    "Public Relations",
    "Influencer Marketing",
  ],
  "Retail & Wholesale": [
    "Consumer Goods",
    "Food & Beverage",
    "Fashion & Apparel",
    "Electronics Retail",
    "Home & Living",
    "Wholesale Trade",
  ],
  "Logistics & Delivery": [
    "Same-day Delivery",
    "Intercity Courier",
    "Warehousing",
    "Freight & Cargo",
    "Cold Chain",
    "Last-mile Services",
  ],
  "Manufacturing & Production": [
    "Product Formulation",
    "Packaging",
    "Quality Control",
    "Supply Chain",
    "Equipment & Tools",
    "Contract Manufacturing",
  ],
};

export default function ProfileSettingsView({
  role,
  isSuperAdmin = false,
  navigateToView: navigateToViewProp,
}) {
  const {
    profile,
    loading,
    saving,
    error,
    saveProfile,
    uploadDocument,
    uploadAvatar,
    removeAvatar,
    submitVerification,
    refresh,
  } = useProfile();
  const { navigateToView: navigateFromContext, viewParams } =
    useDashboardNavigationContext();
  const navigateToView = navigateToViewProp || navigateFromContext;
  const navigate = useNavigate();
  const avatarInputRef = useRef(null);
  const avatarPreviewRef = useRef(null);
  const mustComplete =
    viewParams?.complete === "1" || isProfileCompletionRequired();

  const [form, setForm] = useState({
    firstName: "",
    middleName: "",
    lastName: "",
    username: "",
    email: "",
    phone: "",
    address: "",
    cnic: "",
    bio: "",
    headline: "",
    domain: "",
    category: "",
    ntnNumber: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [docErrors, setDocErrors] = useState({});
  const [success, setSuccess] = useState("");
  const [localError, setLocalError] = useState("");
  const [avatarPreview, setAvatarPreview] = useState(null);
  /** Local upload acknowledgements — survives soft refresh URL-mapping gaps. */
  const [localUploads, setLocalUploads] = useState({
    cnicFront: false,
    cnicBack: false,
    ntn: false,
  });
  const [localPictureUploaded, setLocalPictureUploaded] = useState(false);
  /** Lock CNIC after a successful save (or when profile already has one). */
  const [cnicLockedLocal, setCnicLockedLocal] = useState(false);

  const normalizedRole = normalizeRole(role ?? profile?.role);
  const isProvider = isServiceProvider(normalizedRole);
  const isAdmin = isAdminRole(normalizedRole, isSuperAdmin);
  const showNtn = roleRequiresNtn(normalizedRole, profile);
  const showIdentity = roleShowsIdentityDocuments(normalizedRole, profile, isSuperAdmin);
  const showCnicNumber = roleShowsCnicNumber(normalizedRole, profile, isSuperAdmin);
  const usesPlaceholderCnic = roleUsesPlaceholderCnic(normalizedRole, profile);
  const mandatory = useMemo(
    () => getMandatoryProfileFields(normalizedRole, profile, isSuperAdmin),
    [normalizedRole, profile, isSuperAdmin]
  );
  const requiredDocs = useMemo(
    () => getRequiredDocuments(normalizedRole, profile, isSuperAdmin),
    [normalizedRole, profile, isSuperAdmin]
  );

  const draftKey = useMemo(
    () =>
      buildProfileFormDraftKey(
        profile?.userId || profile?.id || localStorage.getItem("userId"),
        normalizedRole,
        "documents"
      ),
    [profile?.userId, profile?.id, normalizedRole]
  );
  const draftReadyRef = useRef(false);
  const formHydratedForKeyRef = useRef("");

  useEffect(() => {
    if (!profile) return;
    if (formHydratedForKeyRef.current === draftKey) return;
    formHydratedForKeyRef.current = draftKey;
    const fromProfile = {
      firstName: profile.firstName ?? "",
      middleName: profile.middleName ?? "",
      lastName: profile.lastName ?? "",
      username: profile.username ?? "",
      email: profile.email ?? "",
      phone: profile.phone ?? "",
      address: profile.address ?? "",
      cnic: profile.cnic ?? "",
      bio: profile.bio ?? "",
      headline: profile.headline ?? "",
      domain: profile.domain ?? "",
      category: profile.category ?? "",
      ntnNumber: profile.ntnNumber ?? "",
    };
    const draft = readSessionFormDraft(draftKey);
    const restored = mergeFormWithDraft(fromProfile, draft?.fields);
    setForm(restored);
    if (draft?.meta?.cnicLockedLocal) {
      setCnicLockedLocal(true);
    }
    if (draft?.meta?.localPictureUploaded) {
      setLocalPictureUploaded(true);
    }
    setLocalUploads({
      cnicFront:
        hasCnicFront(profile) || Boolean(draft?.meta?.localUploads?.cnicFront),
      cnicBack:
        hasCnicBack(profile) || Boolean(draft?.meta?.localUploads?.cnicBack),
      ntn:
        Boolean(profile.ntnDocumentUrl) ||
        Boolean(draft?.meta?.localUploads?.ntn),
    });
    draftReadyRef.current = true;
  }, [profile, draftKey]);

  // Keep typed values across reload while the user is still editing.
  useEffect(() => {
    if (!draftReadyRef.current || !draftKey) return;
    const timer = window.setTimeout(() => {
      writeSessionFormDraft(draftKey, form, {
        cnicLockedLocal,
        localUploads,
        localPictureUploaded,
      });
    }, 200);
    return () => window.clearTimeout(timer);
  }, [form, draftKey, cnicLockedLocal, localUploads, localPictureUploaded]);

  // Keep local upload flags in sync when server confirms documents after refresh.
  useEffect(() => {
    if (!profile) return;
    setLocalUploads((prev) => ({
      cnicFront: prev.cnicFront || hasCnicFront(profile),
      cnicBack: prev.cnicBack || hasCnicBack(profile),
      ntn: prev.ntn || Boolean(profile.ntnDocumentUrl),
    }));
    if (hasProfilePicture(profile)) {
      setLocalPictureUploaded(true);
    }
  }, [profile]);

  // Revoke blob URL only on unmount — not on every preview change (StrictMode-safe).
  useEffect(() => {
    return () => {
      if (avatarPreviewRef.current) {
        URL.revokeObjectURL(avatarPreviewRef.current);
        avatarPreviewRef.current = null;
      }
    };
  }, []);

  const setAvatarPreviewSafe = (nextUrl) => {
    if (avatarPreviewRef.current && avatarPreviewRef.current !== nextUrl) {
      URL.revokeObjectURL(avatarPreviewRef.current);
    }
    avatarPreviewRef.current = nextUrl;
    setAvatarPreview(nextUrl);
  };

  const isRequired = (name) =>
    mandatory.some((f) => f.toLowerCase() === String(name).toLowerCase());

  const serverPictureUrl =
    profile?.profileImageUrl ||
    profile?.avatarUrl ||
    profile?.profilePictureUrl ||
    null;
  const displayAvatarUrl = avatarPreview || serverPictureUrl || null;
  const pictureOk =
    hasProfilePicture(profile) || Boolean(avatarPreview) || localPictureUploaded;
  const cnicFrontOk = hasCnicFront(profile) || localUploads.cnicFront;
  const cnicBackOk = hasCnicBack(profile) || localUploads.cnicBack;
  const existingCnic = String(profile?.cnic ?? "").trim();
  const cnicLocked =
    cnicLockedLocal ||
    (Boolean(existingCnic) && existingCnic !== PLACEHOLDER_CNIC);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => {
      if (name === "domain") {
        const allowed = PROFILE_CATEGORIES_BY_DOMAIN[value] || [];
        const categoryStillValid = allowed.includes(prev.category);
        return {
          ...prev,
          domain: value,
          category: categoryStillValid ? prev.category : "",
        };
      }
      return { ...prev, [name]: value };
    });
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    setSuccess("");
    setLocalError("");
  };

  const categoryOptions = PROFILE_CATEGORIES_BY_DOMAIN[form.domain] || [];

  const validate = () => {
    const errors = {};
    for (const key of mandatory) {
      const value = form[key] ?? "";
      if (!String(value).trim()) {
        errors[key] = "This field is required.";
      }
    }
    if (showNtn && form.ntnNumber.trim()) {
      const ntnErr = validateNtnFormat(form.ntnNumber);
      if (ntnErr) errors.ntnNumber = ntnErr;
    }

    const nextDocErrors = {};
    if (!isAdmin && requiredDocs.includes("profilePicture") && !pictureOk) {
      nextDocErrors.profilePicture = "Profile picture is required.";
    }
    if (!isAdmin && requiredDocs.includes("cnicFront") && !cnicFrontOk) {
      nextDocErrors.cnicFront = "CNIC front (PDF) is required.";
    }
    if (!isAdmin && requiredDocs.includes("cnicBack") && !cnicBackOk) {
      nextDocErrors.cnicBack = "CNIC back (PDF) is required.";
    }

    setFieldErrors(errors);
    setDocErrors(nextDocErrors);
    return Object.keys(errors).length === 0 && Object.keys(nextDocErrors).length === 0;
  };

  const missingRequirements = useMemo(() => {
    const missing = [];
    if (isAdmin) {
      if (!String(form.bio || "").trim()) missing.push("Bio");
      return missing;
    }

    const labels = {
      firstName: "First name",
      middleName: "Middle name",
      lastName: "Last name",
      email: "Email",
      username: "Username",
      phone: "Phone number",
      address: "Address",
      cnic: "CNIC number",
      ntnNumber: "NTN number",
      bio: "Bio",
      headline: "Professional headline",
      domain: "Domain / specialty",
      category: "Category",
    };

    for (const key of mandatory) {
      if (!String(form[key] ?? "").trim()) {
        missing.push(labels[key] || key);
      }
    }

    if (showNtn && form.ntnNumber.trim() && validateNtnFormat(form.ntnNumber)) {
      missing.push("Valid NTN format");
    }

    if (requiredDocs.includes("profilePicture") && !pictureOk) {
      missing.push("Profile picture");
    }
    if (requiredDocs.includes("cnicFront") && !cnicFrontOk) {
      missing.push("CNIC front (PDF)");
    }
    if (requiredDocs.includes("cnicBack") && !cnicBackOk) {
      missing.push("CNIC back (PDF)");
    }

    return missing;
  }, [
    isAdmin,
    form,
    mandatory,
    showNtn,
    requiredDocs,
    pictureOk,
    cnicFrontOk,
    cnicBackOk,
  ]);

  const workflowStatus = String(
    profile?.profileWorkflowStatus ||
      profile?.verificationWorkflowStatus ||
      ""
  ).toLowerCase();
  const verificationStatus = String(profile?.verificationStatus || "").toLowerCase();
  const isSubmittedOrVerified =
    workflowStatus === "submitted" ||
    workflowStatus === "verified" ||
    verificationStatus === "verified";
  const serverProfileComplete =
    profile?.isProfileComplete === true ||
    profile?.profileCompleted === true ||
    (Array.isArray(profile?.missingFields) && profile.missingFields.length === 0) ||
    isSubmittedOrVerified;
  const frontendValid = missingRequirements.length === 0 || serverProfileComplete;

  // Already complete/submitted but still stuck on the completion gate → leave the gate.
  useEffect(() => {
    if (!profile || !mustComplete) return;
    if (!serverProfileComplete) return;
    clearSessionFormDraft(draftKey);
    setProfileCompletionRequired(false);
    persistDashboardSession({
      role: normalizedRole,
      isSuperAdmin,
      requiresProfileCompletion: false,
      dashboardRoute: resolveHomeDashboardRoute(),
    });
    navigate(resolveHomeDashboardRoute(), { replace: true });
  }, [
    profile,
    mustComplete,
    serverProfileComplete,
    draftKey,
    normalizedRole,
    isSuperAdmin,
    navigate,
  ]);

  const unlockAndGoToDashboard = (message = "Profile completed.") => {
    clearSessionFormDraft(draftKey);
    setProfileCompletionRequired(false);
    persistDashboardSession({
      role: normalizedRole,
      isSuperAdmin,
      requiresProfileCompletion: false,
      dashboardRoute: resolveHomeDashboardRoute(),
    });
    setSuccess(message);
    // Client-side only — never full reload (that used to bounce users to landing).
    navigate(resolveHomeDashboardRoute(), { replace: true });
  };

  const resolveStillRequired = (updated, dashboard = null) => {
    // Prefer authoritative profile payload after save.
    if (updated?.isProfileComplete === true || updated?.profileCompleted === true) {
      return false;
    }
    if (
      updated?.requiresProfileCompletion === false ||
      updated?.profileCompletionRequired === false
    ) {
      return false;
    }
    if (Array.isArray(updated?.missingFields) && updated.missingFields.length === 0) {
      return false;
    }

    const fromProfile = readProfileCompletionFlag(updated || {});
    if (!fromProfile && (updated?.isProfileComplete || updated?.profileCompleted)) {
      return false;
    }

    if (dashboard) {
      if (
        dashboard.isProfileComplete === true ||
        dashboard.profileCompleted === true ||
        dashboard.requiresProfileCompletion === false
      ) {
        return false;
      }
      return readProfileCompletionFlag({
        ...dashboard,
        isProfileComplete:
          updated?.isProfileComplete ??
          dashboard.isProfileComplete ??
          dashboard.profileCompleted,
        requiresProfileCompletion:
          dashboard.requiresProfileCompletion ??
          updated?.requiresProfileCompletion,
        profileCompletionRequired:
          dashboard.profileCompletionRequired ??
          updated?.profileCompletionRequired,
      });
    }

    return fromProfile || updated?.isProfileComplete === false;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setSuccess("");
    setLocalError("");
    if (!validate()) return;

    try {
      const payload = usesPlaceholderCnic
        ? { ...form, cnic: PLACEHOLDER_CNIC }
        : form;
      const updated = await saveProfile(payload);
      if (!usesPlaceholderCnic && String(payload.cnic || updated?.cnic || "").trim()) {
        setCnicLockedLocal(true);
      }
      clearSessionFormDraft(draftKey);
      setSuccess("Profile saved.");

      let stillRequired = resolveStillRequired(updated);
      let dashboard = null;
      try {
        dashboard = await fetchDashboardMe();
        stillRequired = resolveStillRequired(updated, dashboard);
      } catch {
        // Dashboard bootstrap can fail while gated; trust profile payload / soft check.
        if (
          stillRequired &&
          isProfileFormComplete(form, normalizedRole, updated ?? profile, isSuperAdmin)
        ) {
          stillRequired = false;
        }
      }

      setProfileCompletionRequired(stillRequired);

      if (!stillRequired && mustComplete) {
        unlockAndGoToDashboard("Profile completed.");
        return;
      }

      if (stillRequired && mustComplete) {
        const missing = Array.isArray(updated?.missingFields)
          ? updated.missingFields.filter(Boolean)
          : [];
        if (missing.length > 0) {
          setLocalError(
            `Still missing for completion: ${missing.join(", ")}. Upload required documents and try again.`
          );
        }
      }

      await refresh({ soft: true });
    } catch (err) {
      const apiFields = err?.fieldErrors || getApiFieldErrors(err);
      if (Object.keys(apiFields).length > 0) {
        setFieldErrors((prev) => ({ ...prev, ...apiFields }));
      }
      setLocalError(err.message || "Unable to save profile.");
    }
  };

  /** Save profile + send verification request to admins, then open role dashboard. */
  const handleSubmitVerification = async () => {
    setLocalError("");
    setSuccess("");

    // Already submitted/verified — release the completion gate immediately.
    if (isSubmittedOrVerified) {
      unlockAndGoToDashboard(
        verificationStatus === "verified" || workflowStatus === "verified"
          ? "Profile verified — opening dashboard."
          : "Already submitted — opening dashboard."
      );
      return;
    }

    if (!validate() && !serverProfileComplete) {
      setLocalError("Please complete all required fields and documents before submitting.");
      return;
    }

    try {
      const payload = usesPlaceholderCnic
        ? { ...form, cnic: PLACEHOLDER_CNIC }
        : form;
      const updated = await saveProfile(payload);
      if (!usesPlaceholderCnic && String(payload.cnic || updated?.cnic || "").trim()) {
        setCnicLockedLocal(true);
      }
      const stillRequired = resolveStillRequired(updated);
      if (stillRequired) {
        const missing = Array.isArray(updated?.missingFields)
          ? updated.missingFields.filter(Boolean)
          : [];
        setLocalError(
          missing.length
            ? `Complete your profile before submitting. Missing: ${missing.join(", ")}`
            : "Complete your profile before submitting for verification."
        );
        setProfileCompletionRequired(true);
        await refresh({ soft: true });
        return;
      }

      await submitVerification();
      unlockAndGoToDashboard("Submitted for approval.");
    } catch (err) {
      const apiFields = err?.fieldErrors || getApiFieldErrors(err);
      if (Object.keys(apiFields).length > 0) {
        setFieldErrors((prev) => ({ ...prev, ...apiFields }));
      }
      const msg = String(err.message || "Unable to submit for verification.");
      // If the server already marked the profile complete/submitted, leave the gate.
      if (
        /already verified/i.test(msg) ||
        (serverProfileComplete && /complete your profile/i.test(msg) === false)
      ) {
        unlockAndGoToDashboard("Opening dashboard.");
        return;
      }
      setLocalError(msg);
    }
  };

  const handleFile = async (e, documentType) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.target.files?.[0];
    if (!file) return;
    setSuccess("");
    setLocalError("");

    const key =
      documentType === "cnic-front"
        ? "cnicFront"
        : documentType === "cnic-back"
          ? "cnicBack"
          : documentType === "ntn"
            ? "ntn"
            : documentType;

    if (documentType === "cnic-front" || documentType === "cnic-back") {
      if (!isPdfFile(file)) {
        setDocErrors((prev) => ({
          ...prev,
          [key]: "CNIC must be a PDF file.",
        }));
        e.target.value = "";
        return;
      }
      if (file.size > MAX_PDF_BYTES) {
        setDocErrors((prev) => ({
          ...prev,
          [key]: "File is too large (max 10 MB).",
        }));
        e.target.value = "";
        return;
      }
    }

    if (documentType === "ntn" && file.size > MAX_PDF_BYTES) {
      setDocErrors((prev) => ({
        ...prev,
        ntn: "File is too large (max 10 MB).",
      }));
      e.target.value = "";
      return;
    }

    setDocErrors((prev) => ({ ...prev, [key]: undefined }));
    try {
      await uploadDocument(file, documentType);
      if (key === "cnicFront" || key === "cnicBack" || key === "ntn") {
        setLocalUploads((prev) => ({ ...prev, [key]: true }));
      }
      setSuccess(
        documentType === "ntn"
          ? "NTN document uploaded."
          : documentType === "cnic-back"
            ? "CNIC back uploaded."
            : documentType === "cnic-front"
              ? "CNIC front uploaded."
              : `${documentType.replace("-", " ").toUpperCase()} uploaded.`
      );
    } catch (err) {
      setDocErrors((prev) => ({
        ...prev,
        [key]: err.message || "Upload failed.",
      }));
      setLocalError(err.message);
    }
    e.target.value = "";
  };

  const handleAvatarChange = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.target.files?.[0];
    if (!file) return;

    if (!isImageFile(file)) {
      setDocErrors((prev) => ({
        ...prev,
        profilePicture: "Please choose an image file (any image format).",
      }));
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setDocErrors((prev) => ({
        ...prev,
        profilePicture: "File is too large (max 5 MB).",
      }));
      return;
    }

    setAvatarPreviewSafe(URL.createObjectURL(file));
    setLocalPictureUploaded(true);
    setDocErrors((prev) => ({ ...prev, profilePicture: undefined }));
    setSuccess("");
    setLocalError("");
    try {
      await uploadAvatar(file);
      setSuccess("Profile picture updated.");
    } catch (err) {
      setLocalPictureUploaded(false);
      setDocErrors((prev) => ({
        ...prev,
        profilePicture: err.message || "Upload failed.",
      }));
      setLocalError(err.message);
    }
    e.target.value = "";
  };

  const handleRemoveAvatar = async () => {
    setSuccess("");
    setLocalError("");
    try {
      await removeAvatar();
      setAvatarPreviewSafe(null);
      setLocalPictureUploaded(false);
      setSuccess("Profile picture removed.");
      if (mustComplete && requiredDocs.includes("profilePicture")) {
        setDocErrors((prev) => ({
          ...prev,
          profilePicture: "Profile picture is required.",
        }));
      }
    } catch (err) {
      setLocalError(err.message);
    }
  };

  return (
    <>
      <PageHeader
        title={isAdmin ? "Admin Profile" : "Documents & verification"}
        icon="settings"
        subtitle=""
      />

      {mustComplete && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Please complete your profile before continuing.
        </div>
      )}

      <div className="max-w-3xl rounded-xl border border-slate-100 bg-white p-4 shadow-md sm:p-6 md:p-8">
        {loading ? (
          <LoadingInline label="Loading profile…" />
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6" noValidate>
            <section className="flex flex-wrap items-center gap-5 border-b border-slate-200 pb-6">
              <UserAvatar
                user={profile}
                imageUrl={displayAvatarUrl}
                name={
                  [form.firstName, form.lastName].filter(Boolean).join(" ") ||
                  form.username ||
                  profile?.displayName
                }
                role={normalizedRole}
                size="xl"
                shape="circle"
                showVerifiedBadge
                className="ring-2 ring-white shadow-md"
              />
              <div className="min-w-0 w-full flex-1 space-y-2 sm:min-w-[200px]">
                <p className="flex items-center gap-1.5 text-sm font-medium text-slate-900">
                  Profile picture
                  {!isAdmin && requiredDocs.includes("profilePicture") ? (
                    <span className="text-red-500"> *</span>
                  ) : null}
                  <UploadTypeInfo tip="Accepted formats: any image type (max 5 MB)." />
                </p>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleAvatarChange}
                  onClick={(e) => e.stopPropagation()}
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      avatarInputRef.current?.click();
                    }}
                    className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-200 disabled:opacity-50"
                  >
                    {saving ? "Uploading..." : pictureOk ? "Replace photo" : "Upload photo"}
                  </button>
                  {pictureOk && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleRemoveAvatar}
                      className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      Remove
                    </button>
                  )}
                </div>
                {docErrors.profilePicture && (
                  <p className="text-xs text-red-600">{docErrors.profilePicture}</p>
                )}
              </div>
            </section>

            {!isAdmin && (
              <VerificationStatusPanel
                user={profile}
                showRejectionReason
                showExplanation={false}
              />
            )}

            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Required fields are marked *
            </p>

            <div className="grid gap-4 sm:grid-cols-3">
              <Field
                label="First name"
                name="firstName"
                value={form.firstName}
                onChange={handleChange}
                required={isRequired("firstName")}
                error={fieldErrors.firstName}
              />
              <Field
                label="Middle name"
                name="middleName"
                value={form.middleName}
                onChange={handleChange}
                required={isRequired("middleName")}
                error={fieldErrors.middleName}
              />
              <Field
                label="Last name"
                name="lastName"
                value={form.lastName}
                onChange={handleChange}
                required={isRequired("lastName")}
                error={fieldErrors.lastName}
              />
            </div>

            <Field
              label="Email"
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              required={isRequired("email")}
              error={fieldErrors.email}
            />

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-900">Role</label>
              <input
                type="text"
                value={normalizedRole}
                readOnly
                className={`${inputClass} capitalize bg-slate-50 text-slate-700`}
                aria-label="Role"
              />
            </div>

            {!isAdmin && (
              <>
                <Field
                  label="Username"
                  name="username"
                  value={form.username}
                  onChange={handleChange}
                  required={isRequired("username")}
                  error={fieldErrors.username}
                />
                <Field
                  label="Phone number"
                  name="phone"
                  value={form.phone}
                  onChange={handleChange}
                  required={isRequired("phone")}
                  error={fieldErrors.phone}
                />
                <Field
                  label="Address"
                  name="address"
                  value={form.address}
                  onChange={handleChange}
                  required={isRequired("address")}
                  error={fieldErrors.address}
                />
              </>
            )}

            {showCnicNumber && (
              <Field
                label="CNIC number"
                name="cnic"
                value={form.cnic}
                onChange={handleChange}
                required={isRequired("cnic")}
                error={fieldErrors.cnic}
                readOnly={cnicLocked}
                hint={
                  cnicLocked
                    ? "CNIC is locked after profile details are saved."
                    : undefined
                }
              />
            )}

            {showNtn && (
              <Field
                label="NTN number"
                name="ntnNumber"
                value={form.ntnNumber}
                onChange={handleChange}
                required={isRequired("ntnNumber")}
                error={fieldErrors.ntnNumber}
              />
            )}

            {isProvider && !isAdmin && (
              <>
                <Field
                  label="Professional headline"
                  name="headline"
                  value={form.headline}
                  onChange={handleChange}
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <SelectField
                    label="Domain / specialty"
                    name="domain"
                    value={form.domain}
                    onChange={handleChange}
                    required={isRequired("domain")}
                    error={fieldErrors.domain}
                    placeholder="Select a domain"
                    options={PROFILE_DOMAINS}
                  />
                  <SelectField
                    label="Category"
                    name="category"
                    value={form.category}
                    onChange={handleChange}
                    required={isRequired("category")}
                    error={fieldErrors.category}
                    placeholder={
                      form.domain ? "Select a category" : "Select a domain first"
                    }
                    options={categoryOptions}
                    disabled={!form.domain}
                  />
                </div>
              </>
            )}

            {(showIdentity || showNtn) && (
              <div className="space-y-3 border-t border-slate-100 pt-4">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {showIdentity ? "Identity documents" : "Business documents"}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {showIdentity
                      ? "Upload clear PDF scans. Max 10 MB each."
                      : "Upload your NTN document if available. Max 10 MB."}
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {showIdentity && (
                    <>
                      <DocumentUploadField
                        label="CNIC front"
                        required
                        accept="application/pdf,.pdf"
                        hint="PDF · max 10 MB"
                        uploaded={cnicFrontOk}
                        viewUrl={
                          profile?.cnicFrontUrl ||
                          (cnicFrontOk
                            ? buildDocumentViewUrl("cnic-front")
                            : null)
                        }
                        error={docErrors.cnicFront}
                        disabled={saving}
                        onChange={(e) => handleFile(e, "cnic-front")}
                      />
                      <DocumentUploadField
                        label="CNIC back"
                        required
                        accept="application/pdf,.pdf"
                        hint="PDF · max 10 MB"
                        uploaded={cnicBackOk}
                        viewUrl={
                          profile?.cnicBackUrl ||
                          (cnicBackOk ? buildDocumentViewUrl("cnic-back") : null)
                        }
                        error={docErrors.cnicBack}
                        disabled={saving}
                        onChange={(e) => handleFile(e, "cnic-back")}
                      />
                    </>
                  )}
                  {showNtn && (
                    <DocumentUploadField
                      label="NTN document"
                      accept="application/pdf,.pdf,image/*"
                      hint="PDF or image · max 10 MB"
                      uploaded={
                        Boolean(profile?.ntnDocumentUrl) || localUploads.ntn
                      }
                      viewUrl={
                        profile?.ntnDocumentUrl ||
                        (localUploads.ntn ? buildDocumentViewUrl("ntn") : null)
                      }
                      error={docErrors.ntn}
                      disabled={saving}
                      onChange={(e) => handleFile(e, "ntn")}
                    />
                  )}
                </div>
              </div>
            )}

            <div className="border-t border-slate-100 pt-4">
              <label className="mb-2 block text-sm font-medium text-slate-900">
                Short bio
                {isAdmin || isRequired("bio") ? (
                  <span className="text-red-500"> *</span>
                ) : null}
              </label>
              <textarea
                name="bio"
                rows={4}
                value={form.bio}
                onChange={handleChange}
                className={inputClass}
                placeholder="Write a short introduction about yourself..."
                maxLength={500}
              />
              <p className="mt-1 text-xs text-slate-400">
                {(form.bio || "").length}/500
              </p>
              {fieldErrors.bio && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.bio}</p>
              )}
            </div>

            {(localError || error) && (
              <p className="text-sm text-red-600">{localError || error}</p>
            )}
            {success && <p className="text-sm text-emerald-700">{success}</p>}

            {mustComplete && !frontendValid && missingRequirements.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                <p className="font-semibold">Still required before you can continue:</p>
                <ul className="mt-1.5 list-disc space-y-0.5 pl-5">
                  {missingRequirements.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-col gap-3 pt-2 sm:flex-row">
              <button
                type="submit"
                disabled={saving || (mustComplete && !frontendValid)}
                className="flex-1 rounded-lg bg-blue-600 px-4 py-2.5 font-medium text-white hover:bg-blue-500 disabled:bg-slate-400"
              >
                {saving ? "Saving..." : mustComplete ? "Save & Continue" : "Save Profile"}
              </button>

              {!isAdmin && (
                <button
                  type="button"
                  disabled={
                    saving ||
                    verificationStatus === "verified" ||
                    workflowStatus === "verified" ||
                    (mustComplete && !frontendValid)
                  }
                  onClick={handleSubmitVerification}
                  className="flex-1 rounded-lg bg-emerald-600 px-4 py-2.5 font-medium text-white hover:bg-emerald-500 disabled:bg-slate-400"
                >
                  {saving
                    ? "Submitting…"
                    : verificationStatus === "rejected" || workflowStatus === "rejected"
                      ? "Resubmit for verification"
                      : isSubmittedOrVerified
                        ? "Continue to dashboard"
                        : "Submit for verification"}
                </button>
              )}

              {!mustComplete && (
                <button
                  type="button"
                  onClick={() => navigateToView(VIEW_KEYS.PROFILE)}
                  className="rounded-lg border border-slate-200 px-4 py-2.5 font-medium text-slate-700 hover:bg-slate-50"
                >
                  Back to My Profile
                </button>
              )}

              {mustComplete && (serverProfileComplete || !isProfileCompletionRequired()) && (
                <button
                  type="button"
                  onClick={() => unlockAndGoToDashboard("Continuing to dashboard.")}
                  className="rounded-lg border border-slate-200 px-4 py-2.5 font-medium text-slate-700 hover:bg-slate-50"
                >
                  Continue to dashboard
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </>
  );
}

function UploadTypeInfo({ tip }) {
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        className="peer inline-flex h-4 w-4 items-center justify-center rounded-full border border-slate-300 bg-white text-[10px] font-bold leading-none text-slate-500 hover:border-slate-400 hover:text-slate-700"
        aria-label={tip}
        title={tip}
      >
        i
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1.5 w-max max-w-[14rem] -translate-x-1/2 rounded-md bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium leading-snug text-white opacity-0 shadow-lg transition-opacity peer-hover:opacity-100 peer-focus:opacity-100"
      >
        {tip}
      </span>
    </span>
  );
}

function Field({
  label,
  name,
  value,
  onChange,
  type = "text",
  required,
  error,
  readOnly = false,
  hint,
}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-slate-900">
        {label}
        {required && !readOnly ? <span className="text-red-500"> *</span> : null}
      </label>
      <input
        type={type}
        name={name}
        value={value}
        onChange={readOnly ? undefined : onChange}
        readOnly={readOnly}
        className={
          readOnly
            ? `${inputClass} bg-slate-50 text-slate-700 cursor-default`
            : inputClass
        }
        aria-invalid={Boolean(error)}
        aria-readonly={readOnly || undefined}
      />
      {hint && !error ? (
        <p className="mt-1 text-xs text-slate-500">{hint}</p>
      ) : null}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

function SelectField({
  label,
  name,
  value,
  onChange,
  options = [],
  placeholder = "Select…",
  required,
  error,
  disabled = false,
}) {
  const safeValue = options.includes(value) ? value : "";
  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-slate-900">
        {label}
        {required ? <span className="text-red-500"> *</span> : null}
      </label>
      <select
        name={name}
        value={safeValue}
        onChange={onChange}
        disabled={disabled}
        className={`${inputClass} disabled:bg-slate-50 disabled:text-slate-400`}
        aria-invalid={Boolean(error)}
      >
        <option value="">{placeholder}</option>
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

/** Polished document upload card with authenticated View. */
function DocumentUploadField({
  label,
  onChange,
  accept,
  hint,
  uploaded,
  viewUrl,
  error,
  required,
  disabled,
}) {
  const inputRef = useRef(null);

  const openPicker = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) inputRef.current?.click();
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className={`rounded-xl border p-4 transition ${
        error
          ? "border-red-300 bg-red-50/40"
          : uploaded
            ? "border-emerald-200 bg-emerald-50/40"
            : "border-slate-200 bg-slate-50/60"
      }`}
    >
      <div className="flex items-start gap-3">
        <span
          className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
            uploaded
              ? "bg-emerald-100 text-emerald-700"
              : "bg-white text-slate-500 shadow-sm ring-1 ring-slate-200"
          }`}
        >
          <AppIcon name={uploaded ? "circle-check" : "file-text"} size="md" />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-slate-900">
              {label}
              {required ? <span className="text-red-500"> *</span> : null}
            </p>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                uploaded
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {uploaded ? "Uploaded" : "Required"}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">{hint}</p>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openPicker}
              disabled={disabled}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <AppIcon name="upload" size="xs" />
              {uploaded ? "Replace" : "Upload PDF"}
            </button>

            {uploaded && viewUrl ? (
              <AuthenticatedDocumentLink
                href={viewUrl}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <AppIcon name="eye" size="xs" />
                View
              </AuthenticatedDocumentLink>
            ) : null}
          </div>
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={onChange}
        onClick={(e) => e.stopPropagation()}
        disabled={disabled}
        className="sr-only"
        tabIndex={-1}
      />
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}
