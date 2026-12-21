import React, { useEffect, useState } from "react";
import { LoadingInline } from "../../../Constants/LoadingScreen";
import UserAvatar from "../../../src/components/ui/UserAvatar";
import VerificationStatusBadge from "../../../src/components/ui/VerificationStatusBadge";
import VerifiedBadge from "../../../src/components/ui/VerifiedBadge";
import AppIcon from "../../../src/components/ui/AppIcon";
import ConfirmDialog from "../../../src/components/ui/ConfirmDialog";
import { Alert, AlertDescription, AlertTitle } from "../../../src/components/ui/Alert";
import { useToast } from "../../../src/components/ui/ToastProvider";
import RejectVerificationModal from "../../components/verification/RejectVerificationModal";
import VerificationDocumentsModal from "../../components/verification/VerificationDocumentsModal";
import RejectionHistoryPanel from "../../components/verification/RejectionHistoryPanel";
import {
  fetchAdminUserProfile,
  updateAdminUserProfile,
} from "../../../src/api/profilesApi";
import {
  approveVerification,
  rejectVerification,
} from "../../../src/api/verificationApi";
import { getApiErrorMessage } from "../../../src/api/authApi";
import { buildProfileUpdatePayload } from "../../../src/utils/profileUtils";
import AuthenticatedDocumentLink from "../../../src/components/ui/AuthenticatedDocumentLink";
import { roleRequiresNtn } from "../../../src/utils/profileRequirements";
import {
  resolveVerificationStatus,
  VERIFICATION_STATUS,
} from "../../../src/utils/verificationStatus";
import { VIEW_KEYS } from "../../constants/views";

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-sm outline-none transition focus:border-[#0a66c2] focus:ring-2 focus:ring-[#0a66c2]/20";

export default function AdminUserProfileView({
  userId,
  navigateToView,
  onStatsRefresh,
}) {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const [rejectOpen, setRejectOpen] = useState(false);
  const [docsOpen, setDocsOpen] = useState(false);
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [form, setForm] = useState({});
  const { showToast } = useToast();

  const load = async () => {
    if (!userId) return;
    setLoading(true);
    setError("");
    try {
      const data = await fetchAdminUserProfile(userId);
      setProfile(data);
      setForm({
        firstName: data.firstName ?? "",
        middleName: data.middleName ?? "",
        lastName: data.lastName ?? "",
        email: data.email ?? "",
        phone: data.phone ?? "",
        address: data.address ?? "",
        cnic: data.cnic ?? "",
        ntnNumber: data.ntnNumber ?? "",
        username: data.username ?? "",
      });
    } catch (err) {
      setProfile(null);
      setError(getApiErrorMessage(err, "Unable to load user profile."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  if (!userId) {
    return <p className="py-10 text-center text-slate-500">No user selected.</p>;
  }

  const status = resolveVerificationStatus(profile || {});
  const showNtn = roleRequiresNtn(profile?.role, profile);
  const canVerify =
    status === VERIFICATION_STATUS.UNVERIFIED ||
    status === VERIFICATION_STATUS.REJECTED;
  const isVerified = status === VERIFICATION_STATUS.VERIFIED;
  const displayName = profile?.displayName || profile?.username || "User";

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const updated = await updateAdminUserProfile(
        userId,
        buildProfileUpdatePayload(form)
      );
      setProfile(updated);
      setEditing(false);
      showToast({ title: "Profile updated" });
    } catch (err) {
      const msg = getApiErrorMessage(err, "Unable to save profile.");
      setError(msg);
      showToast({ title: "Save failed", description: msg, tone: "error" });
    } finally {
      setSaving(false);
    }
  };

  const refreshDashboardCounts = () => {
    onStatsRefresh?.();
    window.dispatchEvent(new CustomEvent("dashboard:stats-refresh"));
  };

  const handleApprove = async () => {
    setBusy(true);
    setError("");
    setVerifyOpen(false);
    try {
      await approveVerification(userId, "Approved");
      await load();
      refreshDashboardCounts();
      showToast({ title: "User verified" });
    } catch (err) {
      const msg = getApiErrorMessage(err, "Verification failed.");
      setError(msg);
      showToast({ title: "Verification failed", description: msg, tone: "error" });
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async (reason) => {
    setBusy(true);
    setError("");
    try {
      await rejectVerification(userId, reason);
      setRejectOpen(false);
      await load();
      refreshDashboardCounts();
      showToast({ title: "User rejected", tone: "warning" });
    } catch (err) {
      const msg = getApiErrorMessage(err, "Rejection failed.");
      setError(msg);
      showToast({ title: "Rejection failed", description: msg, tone: "error" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl animate-[fadeIn_280ms_ease-out]">
      <button
        type="button"
        onClick={() => navigateToView?.(VIEW_KEYS.USERS)}
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 transition hover:text-[#0a66c2]"
      >
        <AppIcon name="chevron-left" size="sm" className="!h-4 !w-4" />
        Back to Manage Users
      </button>

      {error ? (
        <Alert variant="error" className="mb-4">
          <AlertTitle>Something went wrong</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <ConfirmDialog
        open={verifyOpen}
        title="Verify user?"
        message="Mark this account as verified."
        confirmLabel="Verify"
        busy={busy}
        onConfirm={handleApprove}
        onCancel={() => setVerifyOpen(false)}
      />

      {loading ? (
        <LoadingInline label="Loading profile…" />
      ) : !profile ? (
        <p className="py-10 text-slate-500">User not found.</p>
      ) : (
        <div className="space-y-5">
          <article className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_18px_50px_rgba(15,23,42,0.08)]">
            <div className="relative h-36 overflow-hidden sm:h-44">
              <div className="absolute inset-0 bg-[linear-gradient(135deg,#0f172a_0%,#1e3a5f_42%,#0a66c2_100%)]" />
              <div
                className="absolute inset-0 opacity-40"
                style={{
                  backgroundImage:
                    "radial-gradient(circle at 18% 20%, rgba(125,211,252,0.45) 0%, transparent 42%), radial-gradient(circle at 88% 10%, rgba(255,255,255,0.18) 0%, transparent 36%), radial-gradient(circle at 70% 90%, rgba(56,189,248,0.22) 0%, transparent 40%)",
                }}
              />
              <div
                className="absolute inset-0 opacity-[0.12]"
                style={{
                  backgroundImage:
                    "linear-gradient(rgba(255,255,255,0.35) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.35) 1px, transparent 1px)",
                  backgroundSize: "28px 28px",
                }}
              />
              <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-center justify-between gap-2 sm:left-8 sm:right-8">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-white backdrop-blur-md ring-1 ring-white/20">
                  <AppIcon name="shield" size="sm" className="!h-3.5 !w-3.5" />
                  Admin review
                </span>
                <VerificationStatusBadge status={status} className="!bg-white/15 !text-white ring-1 ring-white/25 backdrop-blur-md" />
              </div>
            </div>

            <div className="relative px-5 pb-6 sm:px-8">
              <div className="-mt-12 flex flex-col gap-5 sm:-mt-14 sm:flex-row sm:items-end sm:justify-between">
                <div className="relative w-fit">
                  <div className="rounded-[1.35rem] bg-white p-1.5 shadow-lg ring-1 ring-slate-200/80">
                    <UserAvatar
                      user={profile}
                      name={displayName}
                      role={profile.role}
                      size="xl"
                      shape="rounded"
                      showVerifiedBadge={false}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:pb-1">
                  <button
                    type="button"
                    onClick={() => setDocsOpen(true)}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
                  >
                    <AppIcon name="file-text" size="sm" className="!h-4 !w-4" />
                    View Documents
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing((v) => !v)}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#0a66c2] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#004182]"
                  >
                    <AppIcon name={editing ? "x" : "settings"} size="sm" className="!h-4 !w-4" />
                    {editing ? "Cancel edit" : "Edit Profile"}
                  </button>
                  {canVerify ? (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setVerifyOpen(true)}
                        className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-500 disabled:opacity-50"
                      >
                        <AppIcon name="circle-check" size="sm" className="!h-4 !w-4" />
                        Verify
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setRejectOpen(true)}
                        className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-red-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-red-500 disabled:opacity-50"
                      >
                        <AppIcon name="x" size="sm" className="!h-4 !w-4" />
                        Reject
                      </button>
                    </>
                  ) : null}
                </div>
              </div>

              <div className="mt-5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[1.75rem]">
                    {displayName}
                  </h1>
                  {isVerified ? <VerifiedBadge user={profile} size="lg" /> : null}
                </div>
                <p className="mt-1.5 text-sm font-medium capitalize text-slate-500">
                  {profile.role || "Member"}
                  {profile.username ? (
                    <span className="text-slate-400"> · @{profile.username}</span>
                  ) : null}
                </p>
              </div>

              <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <InfoTile
                  icon="mail"
                  label="Email"
                  value={profile.email || "—"}
                />
                <InfoTile
                  icon="phone"
                  label="Phone"
                  value={profile.phone || "—"}
                />
                <InfoTile
                  icon="credit-card"
                  label="CNIC"
                  value={profile.cnic || "—"}
                />
                {showNtn ? (
                  <InfoTile
                    icon="briefcase"
                    label="NTN"
                    value={profile.ntnNumber || "—"}
                  />
                ) : (
                  <InfoTile
                    icon="map-pin"
                    label="Address"
                    value={profile.address || "—"}
                  />
                )}
              </div>
            </div>
          </article>

          <div className="grid gap-5 lg:grid-cols-12">
            <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_12px_40px_rgba(15,23,42,0.06)] lg:col-span-5">
              <div
                className={`px-5 py-4 sm:px-6 ${
                  isVerified
                    ? "bg-gradient-to-r from-sky-50 to-white"
                    : status === VERIFICATION_STATUS.REJECTED
                      ? "bg-gradient-to-r from-red-50 to-white"
                      : "bg-gradient-to-r from-slate-50 to-white"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-base font-bold tracking-tight text-slate-900">
                    Verification
                  </h2>
                  <VerificationStatusBadge status={status} />
                </div>
              </div>

              <div className="space-y-4 px-5 py-5 sm:px-6">
                {isVerified ? (
                  <div className="grid gap-3">
                    <MetaRow
                      label="Verified date"
                      value={
                        profile.verifiedDate
                          ? new Date(profile.verifiedDate).toLocaleString()
                          : "—"
                      }
                    />
                    <MetaRow
                      label="Verified by"
                      value={profile.verifiedBy || "—"}
                    />
                  </div>
                ) : status === VERIFICATION_STATUS.REJECTED &&
                  profile.rejectionReason ? (
                  <p className="rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm leading-relaxed text-red-800">
                    Latest reason: {profile.rejectionReason}
                  </p>
                ) : (
                  <p className="text-sm leading-relaxed text-slate-600">
                    This account is waiting for document review and admin
                    approval.
                  </p>
                )}

                {(profile.cnicFrontUrl ||
                  profile.cnicBackUrl ||
                  profile.ntnDocumentUrl) && (
                  <div className="border-t border-slate-100 pt-4">
                    <p className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
                      Documents
                    </p>
                    <div className="grid gap-2">
                      {profile.cnicFrontUrl && (
                        <DocLink label="CNIC Front" url={profile.cnicFrontUrl} />
                      )}
                      {profile.cnicBackUrl && (
                        <DocLink label="CNIC Back" url={profile.cnicBackUrl} />
                      )}
                      {profile.ntnDocumentUrl && (
                        <DocLink
                          label="NTN Document"
                          url={profile.ntnDocumentUrl}
                        />
                      )}
                    </div>
                  </div>
                )}
              </div>
            </section>

            <section className="space-y-5 lg:col-span-7">
              {status === VERIFICATION_STATUS.REJECTED && (
                <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_12px_40px_rgba(15,23,42,0.06)] sm:p-6">
                  <h3 className="mb-3 text-base font-bold tracking-tight text-slate-900">
                    Rejection history
                  </h3>
                  <RejectionHistoryPanel userId={userId} />
                </div>
              )}

              {editing ? (
                <form
                  onSubmit={handleSave}
                  className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_12px_40px_rgba(15,23,42,0.06)] sm:p-6"
                >
                  <div className="mb-5 flex items-center justify-between gap-3">
                    <h3 className="text-base font-bold tracking-tight text-slate-900">
                      Edit profile
                    </h3>
                    <span className="text-xs font-medium text-slate-400">
                      Admin-only fields
                    </span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <EditField
                      label="First name"
                      name="firstName"
                      form={form}
                      setForm={setForm}
                    />
                    <EditField
                      label="Middle name"
                      name="middleName"
                      form={form}
                      setForm={setForm}
                    />
                    <EditField
                      label="Last name"
                      name="lastName"
                      form={form}
                      setForm={setForm}
                    />
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <EditField
                      label="Email"
                      name="email"
                      form={form}
                      setForm={setForm}
                    />
                    <EditField
                      label="Phone"
                      name="phone"
                      form={form}
                      setForm={setForm}
                    />
                    <EditField
                      label="Address"
                      name="address"
                      form={form}
                      setForm={setForm}
                    />
                    <EditField
                      label="CNIC"
                      name="cnic"
                      form={form}
                      setForm={setForm}
                    />
                    {showNtn ? (
                      <EditField
                        label="NTN"
                        name="ntnNumber"
                        form={form}
                        setForm={setForm}
                      />
                    ) : null}
                  </div>
                  <div className="mt-5 flex flex-wrap gap-2">
                    <button
                      type="submit"
                      disabled={saving}
                      className="inline-flex h-10 items-center rounded-xl bg-[#0a66c2] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#004182] disabled:opacity-50"
                    >
                      {saving ? "Saving..." : "Save changes"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="inline-flex h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <div className="rounded-3xl border border-dashed border-slate-200 bg-gradient-to-br from-slate-50 via-white to-sky-50/60 px-5 py-8 text-center sm:px-8">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0a66c2]/10 text-[#0a66c2]">
                    <AppIcon name="user" size="lg" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-slate-900">
                    Profile overview
                  </h3>
                  <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-500">
                    Review identity details above, open verification documents,
                    or edit profile fields when something needs correcting.
                  </p>
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {rejectOpen && (
        <RejectVerificationModal
          userLabel={profile?.username || profile?.email}
          submitting={busy}
          onClose={() => setRejectOpen(false)}
          onConfirm={handleReject}
        />
      )}
      {docsOpen && (
        <VerificationDocumentsModal
          userId={userId}
          userLabel={profile?.username || profile?.email}
          seedProfile={profile}
          onClose={() => setDocsOpen(false)}
        />
      )}
    </div>
  );
}

function InfoTile({ icon, label, value }) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-3 transition hover:border-slate-300 hover:bg-white">
      <div className="flex items-center gap-2 text-slate-400">
        <AppIcon name={icon} size="sm" className="!h-3.5 !w-3.5" />
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em]">
          {label}
        </p>
      </div>
      <p className="mt-1.5 break-all text-sm font-semibold text-slate-800">
        {value}
      </p>
    </div>
  );
}

function MetaRow({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-2xl bg-slate-50 px-3.5 py-3">
      <span className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
        {label}
      </span>
      <span className="text-right text-sm font-semibold text-slate-800">
        {value}
      </span>
    </div>
  );
}

function DocLink({ label, url }) {
  if (!url) return null;
  return (
    <AuthenticatedDocumentLink
      href={url}
      className="inline-flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-[#0a66c2] transition hover:border-[#0a66c2]/40 hover:bg-sky-50"
    >
      <span>{label}</span>
      <AppIcon name="eye" size="sm" className="!h-4 !w-4" />
    </AuthenticatedDocumentLink>
  );
}

function EditField({ label, name, form, setForm }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold text-slate-600">
        {label}
      </label>
      <input
        className={inputClass}
        value={form[name] ?? ""}
        onChange={(e) =>
          setForm((prev) => ({ ...prev, [name]: e.target.value }))
        }
      />
    </div>
  );
}
