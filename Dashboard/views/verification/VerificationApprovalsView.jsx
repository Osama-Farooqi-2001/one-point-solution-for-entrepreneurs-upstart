import React, { useEffect, useMemo, useState } from "react";
import PageHeader from "../../components/common/PageHeader";
import TablePagination from "../../components/common/TablePagination";
import { LoadingInline } from "../../../Constants/LoadingScreen";
import AppIcon from "../../../src/components/ui/AppIcon";
import VerificationStatusBadge from "../../../src/components/ui/VerificationStatusBadge";
import RejectVerificationModal from "../../components/verification/RejectVerificationModal";
import VerificationDocumentsModal from "../../components/verification/VerificationDocumentsModal";
import RejectionHistoryPanel from "../../components/verification/RejectionHistoryPanel";
import {
  fetchPendingVerifications,
  approveVerification,
  rejectVerification,
} from "../../../src/api/verificationApi";
import { getApiErrorMessage } from "../../../src/api/authApi";
import { VIEW_KEYS } from "../../constants/views";

const PAGE_SIZE = 10;

function initialsFromItem(item) {
  const raw = String(
    item.userName ?? item.username ?? item.displayName ?? item.email ?? "?"
  ).trim();
  const parts = raw.split(/[.\s_-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
  }
  return raw.slice(0, 2).toUpperCase() || "?";
}

function roleLabel(role) {
  const value = String(role || "—").trim();
  if (!value) return "—";
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export default function VerificationApprovalsView({ navigateToView }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [docsTarget, setDocsTarget] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [page, setPage] = useState(1);

  const load = () => {
    setLoading(true);
    setError("");
    fetchPendingVerifications()
      .then(setItems)
      .catch((err) => {
        setItems([]);
        setError(getApiErrorMessage(err, "Unable to load pending verifications."));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);

  useEffect(() => {
    if (page !== safePage) setPage(safePage);
  }, [page, safePage]);

  const pageItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return items.slice(start, start + PAGE_SIZE);
  }, [items, safePage]);

  const userLabel = (item) =>
    item.userName ?? item.username ?? item.displayName ?? item.email ?? `User ${item.userId}`;

  const openProfile = (item) => {
    const userId = item.userId ?? item.id;
    if (!userId) return;
    navigateToView?.(VIEW_KEYS.ADMIN_USER_PROFILE, { userId: String(userId) });
  };

  const handleApprove = async (item) => {
    setError("");
    setSuccess("");
    setBusyId(item.userId);
    try {
      await approveVerification(item.userId, "Approved");
      setItems((prev) => prev.filter((row) => String(row.userId) !== String(item.userId)));
      setSuccess(`${userLabel(item)} is now Verified.`);
    } catch (err) {
      setError(getApiErrorMessage(err, "Approval failed."));
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectConfirm = async (reason) => {
    if (!rejectTarget) return;
    setError("");
    setSuccess("");
    setBusyId(rejectTarget.userId);
    try {
      await rejectVerification(rejectTarget.userId, reason);
      setItems((prev) =>
        prev.filter((row) => String(row.userId) !== String(rejectTarget.userId))
      );
      setSuccess(`${userLabel(rejectTarget)} has been marked Rejected.`);
      setRejectTarget(null);
    } catch (err) {
      setError(getApiErrorMessage(err, "Rejection failed."));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <PageHeader title="Verification Approvals" icon="shield-check" subtitle="" />

      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {success && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {success}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex justify-end border-b border-slate-200 px-4 py-2.5 sm:px-5">
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <AppIcon name="refresh-cw" size="xs" />
            Refresh
          </button>
        </div>

        {loading ? (
          <LoadingInline label="Loading approvals…" />
        ) : (
          <>
            <div className="table-scroll">
              <table className="w-full min-w-[56rem] border-collapse text-left">
                <thead>
                  <tr className="data-grid-head border-b border-slate-200">
                    <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500 sm:px-5">
                      User
                    </th>
                    <th className="hidden px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500 md:table-cell sm:px-5">
                      Email
                    </th>
                    <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500 sm:px-5">
                      Role
                    </th>
                    <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500 sm:px-5">
                      Status
                    </th>
                    <th className="hidden px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500 lg:table-cell sm:px-5">
                      NTN
                    </th>
                    <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500 sm:px-5">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pageItems.map((item) => {
                    const busy = String(busyId) === String(item.userId);
                    const expanded = String(expandedId) === String(item.userId);
                    const name = userLabel(item);

                    return (
                      <React.Fragment key={item.userId}>
                        <tr className="data-grid-row">
                          <td className="px-4 py-3.5 sm:px-5">
                            <div className="flex min-w-0 items-center gap-3">
                              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#e8f1fb] text-xs font-bold tracking-wide text-[#0a66c2]">
                                {initialsFromItem(item)}
                              </span>
                              <button
                                type="button"
                                onClick={() => openProfile(item)}
                                className="truncate text-left text-sm font-semibold text-[#0a66c2] underline-offset-2 hover:underline"
                              >
                                {name}
                              </button>
                            </div>
                          </td>
                          <td className="hidden px-4 py-3.5 text-sm text-slate-700 md:table-cell sm:px-5">
                            <span className="break-all">{item.email ?? "—"}</span>
                          </td>
                          <td className="px-4 py-3.5 text-sm capitalize text-slate-700 sm:px-5">
                            {roleLabel(item.role)}
                          </td>
                          <td className="px-4 py-3.5 sm:px-5">
                            <VerificationStatusBadge user={item} />
                          </td>
                          <td className="hidden px-4 py-3.5 text-sm tabular-nums text-slate-600 lg:table-cell sm:px-5">
                            {item.ntnNumber || "—"}
                          </td>
                          <td className="px-4 py-3.5 sm:px-5">
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => setDocsTarget(item)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-700"
                              >
                                <AppIcon name="file-text" size="xs" />
                                Docs
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedId(expanded ? null : item.userId)
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                              >
                                <AppIcon name="clock" size="xs" />
                                {expanded ? "Hide" : "History"}
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleApprove(item)}
                                className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                              >
                                {busy ? "…" : "Approve"}
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => setRejectTarget(item)}
                                className="rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-50"
                              >
                                Reject
                              </button>
                            </div>
                          </td>
                        </tr>
                        {expanded && (
                          <tr className="bg-slate-50/80">
                            <td colSpan={6} className="px-4 py-4 sm:px-5">
                              <RejectionHistoryPanel userId={item.userId} />
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}

                  {items.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-6 py-14 text-center">
                        <p className="text-sm font-semibold text-slate-800">
                          No pending verification requests
                        </p>
                        <p className="mt-1 text-sm text-slate-500">
                          New submissions will appear here for review.
                        </p>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <TablePagination
              page={safePage}
              totalPages={totalPages}
              totalItems={items.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
              itemLabel="requests"
            />
          </>
        )}
      </div>

      {rejectTarget && (
        <RejectVerificationModal
          userLabel={userLabel(rejectTarget)}
          submitting={String(busyId) === String(rejectTarget.userId)}
          onClose={() => setRejectTarget(null)}
          onConfirm={handleRejectConfirm}
        />
      )}

      {docsTarget && (
        <VerificationDocumentsModal
          userId={docsTarget.userId}
          userLabel={userLabel(docsTarget)}
          seedProfile={docsTarget}
          onClose={() => setDocsTarget(null)}
        />
      )}
    </>
  );
}
