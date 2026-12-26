import React, { useEffect, useState } from "react";
import PageHeader from "../../components/common/PageHeader";
import { LoadingInline } from "../../../Constants/LoadingScreen";
import { useProfile } from "../../hooks/useProfile";
import { normalizeRole, isAdminRole } from "../../constants/roles";
import AppIcon from "../../../src/components/ui/AppIcon";
import { useToast } from "../../../src/components/ui/ToastProvider";
import UserAvatar from "../../../src/components/ui/UserAvatar";
import VerificationStatusBadge from "../../../src/components/ui/VerificationStatusBadge";
import { roleAllowsBankAccount } from "../../../src/utils/profileRequirements";
import { useDashboardNavigationContext } from "../../context/DashboardNavigationContext";
import { VIEW_KEYS } from "../../constants/views";
import { isProfileCompletionRequired } from "../../../src/utils/authSession";
import EditDetailsSection from "./EditDetailsSection";
import EditPasswordSection from "./EditPasswordSection";
import BankAccountSection from "./BankAccountSection";

const BANNER_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const BANNER_MAX_BYTES = 5 * 1024 * 1024;

const SECTIONS = {
  DETAILS: "details",
  PASSWORD: "password",
  BANK: "bank",
};

/**
 * Authenticated private profile hub.
 * 1) Edit Profile 2) Edit Password 3) Bank Account Details
 */
export default function ProfileView({ username, role, isSuperAdmin = false }) {
  const { profile, loading, error, saving, saveProfile, refresh, uploadBanner } =
    useProfile();
  const { showToast } = useToast();
  const [bannerUploading, setBannerUploading] = useState(false);
  const { navigateToView, viewParams } = useDashboardNavigationContext();
  const mustComplete =
    viewParams?.complete === "1" || isProfileCompletionRequired();
  const [openSection, setOpenSection] = useState(SECTIONS.DETAILS);

  useEffect(() => {
    if (mustComplete) setOpenSection(SECTIONS.DETAILS);
  }, [mustComplete]);

  const normalizedRole = normalizeRole(role ?? profile?.role);
  const isAdmin = isAdminRole(normalizedRole, isSuperAdmin);
  const showBank = roleAllowsBankAccount(normalizedRole, profile || {}, isSuperAdmin);

  const display = profile ?? {};
  const fullName =
    [display.firstName, display.middleName, display.lastName]
      .filter(Boolean)
      .join(" ")
      .trim() ||
    display.displayName ||
    display.username ||
    username;

  const handleBannerChange = async (event) => {
    const input = event.target;
    const file = input.files?.[0];
    // Reset so choosing the same file again still fires a change event.
    input.value = "";
    if (!file) return;

    if (!BANNER_TYPES.includes(file.type)) {
      showToast("Please choose a JPG, PNG, WebP, or GIF image.", { tone: "error" });
      return;
    }
    if (file.size > BANNER_MAX_BYTES) {
      showToast("Banner must be 5 MB or smaller.", { tone: "error" });
      return;
    }

    setBannerUploading(true);
    try {
      await uploadBanner(file);
      showToast("Banner updated.");
    } catch (err) {
      showToast({
        title: "Banner upload failed",
        description: err.message,
        tone: "error",
      });
    }
    setBannerUploading(false);
  };

  const toggle = (key) => {
    setOpenSection((prev) => (prev === key ? null : key));
  };

  return (
    <>
      <PageHeader
        title="My Profile"
        icon="user"
      />

      {mustComplete && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Finish your profile details below, then upload documents if required.
        </div>
      )}

      {loading ? (
        <LoadingInline label="Loading profile…" />
      ) : (
        <div className="mx-auto max-w-3xl space-y-4">
          <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-md">
            <div className="relative h-36 bg-gradient-to-r from-slate-800 to-slate-600 sm:h-44">
              {display.bannerImageUrl ? (
                <img
                  src={display.bannerImageUrl}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : null}
              <label
                className={`absolute right-3 top-3 inline-flex items-center gap-2 rounded-lg bg-black/60 px-3 py-2 text-xs font-semibold text-white transition focus-within:ring-2 focus-within:ring-white hover:bg-black/75 ${
                  bannerUploading ? "cursor-wait opacity-75" : "cursor-pointer"
                }`}
              >
                <input
                  type="file"
                  accept={BANNER_TYPES.join(",")}
                  onChange={handleBannerChange}
                  disabled={bannerUploading}
                  className="sr-only"
                />
                <AppIcon name="upload" size="sm" />
                {bannerUploading
                  ? "Uploading…"
                  : display.bannerImageUrl
                    ? "Change banner"
                    : "Add banner"}
              </label>
            </div>
            <div className="relative -mt-10 px-6 pb-6 sm:px-8">
              <UserAvatar user={display} name={fullName} role={normalizedRole} size="xl" />
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold text-slate-900">{fullName || "Your profile"}</h2>
                <VerificationStatusBadge user={display} />
              </div>
              <p className="text-sm capitalize text-slate-500">{normalizedRole}</p>

              <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                {display.email ? (
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Email
                    </dt>
                    <dd className="mt-0.5 text-sm text-slate-800">{display.email}</dd>
                  </div>
                ) : null}
                {display.username ? (
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Username
                    </dt>
                    <dd className="mt-0.5 text-sm text-slate-800">{display.username}</dd>
                  </div>
                ) : null}
                {display.phone ? (
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Phone
                    </dt>
                    <dd className="mt-0.5 text-sm text-slate-800">{display.phone}</dd>
                  </div>
                ) : null}
                {display.address ? (
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Address
                    </dt>
                    <dd className="mt-0.5 text-sm text-slate-800">{display.address}</dd>
                  </div>
                ) : null}
              </dl>

              {display.bio ? (
                <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-600">
                  {display.bio}
                </p>
              ) : null}

              {!profile && error ? (
                <p className="mt-4 text-sm text-red-600">
                  Unable to load your profile details. Please refresh and try again.
                </p>
              ) : null}
            </div>
          </div>

          <ProfileAction
            index={1}
            title="Edit Profile"
            description=""
            open={openSection === SECTIONS.DETAILS}
            onToggle={() => toggle(SECTIONS.DETAILS)}
          >
            <EditDetailsSection
              profile={profile}
              saving={saving}
              saveProfile={saveProfile}
              refresh={refresh}
              role={normalizedRole}
              isSuperAdmin={isSuperAdmin}
              startEditing={mustComplete}
            />
          </ProfileAction>

          <ProfileAction
            index={2}
            title="Edit Password"
            description="Change your account password."
            open={openSection === SECTIONS.PASSWORD}
            onToggle={() => toggle(SECTIONS.PASSWORD)}
          >
            <EditPasswordSection />
          </ProfileAction>

          {showBank ? (
            <ProfileAction
              index={3}
              title="Bank Account Details"
              description="Private payout information — never shown publicly."
              open={openSection === SECTIONS.BANK}
              onToggle={() => toggle(SECTIONS.BANK)}
            >
              <BankAccountSection />
            </ProfileAction>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-5 py-4 text-sm text-slate-500">
              <span className="font-semibold text-slate-700">3. Bank Account Details</span>
              <p className="mt-1">
                Not available for your role
                {isAdmin || normalizedRole === "entrepreneur"
                  ? ` (${isAdmin ? "Admin" : "Entrepreneur"}).`
                  : "."}
              </p>
            </div>
          )}

          {!isAdmin && (
            <div className="rounded-xl border border-slate-100 bg-white px-5 py-4 shadow-sm">
              <p className="text-sm font-medium text-slate-900">Documents & verification</p>
              <p className="mt-1 text-sm text-slate-500">
                Upload CNIC / photo and submit for admin verification.
              </p>
              <button
                type="button"
                onClick={() =>
                  navigateToView?.(VIEW_KEYS.PROFILE_SETTINGS, {
                    complete: mustComplete ? "1" : undefined,
                  })
                }
                className="mt-3 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                Upload documents
              </button>
            </div>
          )}

          {error && <p className="text-sm text-red-600">{error}</p>}
        </div>
      )}
    </>
  );
}

function ProfileAction({ index, title, description, open, onToggle, children }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-100 bg-white shadow-sm">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-start justify-between gap-3 px-5 py-4 text-left hover:bg-slate-50"
        aria-expanded={open}
      >
        <div>
          <p className="text-sm font-semibold text-slate-900">
            {index}. {title}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">{description}</p>
        </div>
        <span className="mt-0.5 text-slate-400" aria-hidden="true">
          {open ? "−" : "+"}
        </span>
      </button>
      {open && <div className="border-t border-slate-100 px-5 py-5">{children}</div>}
    </div>
  );
}
