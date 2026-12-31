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
import {
  EmptyRow,
  GridToolbar,
  RoleChip,
  UserCell,
} from "../../components/verification/VerificationGridParts";
import {
  ACTION_BUTTON,
  CELL,
  HEAD_CELL,
  matchesSearch,
} from "../../components/verification/verificationGridUtils";

const PAGE_SIZE = 10;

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
  const [search, setSearch] = useState("");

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

  const filtered = useMemo(
    () => items.filter((item) => matchesSearch(item, search)),
    [items, search]
  );

  useEffect(() => {
    setPage(1);
  }, [search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);

  useEffect(() => {
    if (page !== safePage) setPage(safePage);
  }, [page, safePage]);

  const pageItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage]);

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
        <GridToolbar
          title="Pending requests"
          shown={filtered.length}
          total={items.length}
          search={search}
          onSearch={setSearch}
          onRefresh={load}
          refreshing={loading}
        />

        {loading ? (
          <LoadingInline label="Loading approvals…" />
        ) : (
          <>
            <div className="table-scroll">
              <table className="w-full min-w-[56rem] border-collapse text-left">
                <thead>
                  <tr className="data-grid-head border-b border-slate-200">
                    <th className={`${HEAD_CELL}`}>User</th>
                    <th className={`${HEAD_CELL}`}>Role</th>
                    <th className={`${HEAD_CELL}`}>Status</th>
                    <th className={`${HEAD_CELL} hidden lg:table-cell`}>NTN</th>
                    <th className={`${HEAD_CELL} text-right`}>Actions</th>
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
                          <td className={CELL}>
                            <UserCell name={name} email={item.email} onOpen={() => openProfile(item)} />
                          </td>
                          <td className={CELL}>
                            <RoleChip role={item.role} />
                          </td>
                          <td className={CELL}>
                            <VerificationStatusBadge user={item} />
                          </td>
                          <td className={`${CELL} hidden text-sm tabular-nums text-slate-600 lg:table-cell`}>
                            {item.ntnNumber || "—"}
                          </td>
                          <td className={CELL}>
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setDocsTarget(item)}
                                className={ACTION_BUTTON}
                              >
                                <AppIcon name="file-text" size="xs" />
                                Docs
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedId(expanded ? null : item.userId)
                                }
                                className={ACTION_BUTTON}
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
                            <td colSpan={5} className="px-4 py-4 sm:px-5">
                              <RejectionHistoryPanel userId={item.userId} />
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}

                  {filtered.length === 0 && (
                    <EmptyRow
                      colSpan={5}
                      icon="inbox"
                      title={items.length ? "No matching requests" : "No pending verification requests"}
                      hint={
                        items.length
                          ? "Try a different search."
                          : "New submissions will appear here for review."
                      }
                    />
                  )}
                </tbody>
              </table>
            </div>

            <TablePagination
              page={safePage}
              totalPages={totalPages}
              totalItems={filtered.length}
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
