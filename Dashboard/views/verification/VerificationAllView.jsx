import React, { useEffect, useMemo, useState } from "react";
import PageHeader from "../../components/common/PageHeader";
import { LoadingInline } from "../../../Constants/LoadingScreen";
import AppIcon from "../../../src/components/ui/AppIcon";
import VerificationStatusBadge from "../../../src/components/ui/VerificationStatusBadge";
import VerificationDocumentsModal from "../../components/verification/VerificationDocumentsModal";
import RejectionHistoryPanel from "../../components/verification/RejectionHistoryPanel";
import { fetchAllVerifications } from "../../../src/api/verificationApi";
import { getApiErrorMessage } from "../../../src/api/authApi";
import {
  isEffectivelyRejected,
  isEffectivelyUnverified,
  isEffectivelyVerified,
  resolveVerificationStatus,
  VERIFICATION_STATUS,
} from "../../../src/utils/verificationStatus";
import { VIEW_KEYS } from "../../constants/views";
import TablePagination from "../../components/common/TablePagination";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "verified", label: "Verified" },
  { key: "unverified", label: "Unverified" },
  { key: "rejected", label: "Rejected" },
];

const PAGE_SIZE = 10;

function roleLabel(role) {
  const value = String(role || "—").trim();
  if (!value) return "—";
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString();
}

export default function VerificationAllView({ navigateToView }) {
  const [records, setRecords] = useState([]);
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [docsTarget, setDocsTarget] = useState(null);
  const [expandedId, setExpandedId] = useState(null);

  const openProfile = (record) => {
    const userId = record.userId ?? record.id;
    if (!userId) return;
    navigateToView?.(VIEW_KEYS.ADMIN_USER_PROFILE, { userId: String(userId) });
  };

  const load = () => {
    setLoading(true);
    setError("");
    fetchAllVerifications()
      .then(setRecords)
      .catch((err) => {
        setRecords([]);
        setError(getApiErrorMessage(err, "Unable to load verification records."));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    setPage(1);
    setExpandedId(null);
  }, [filter]);

  const filtered = useMemo(() => {
    return records.filter((r) => {
      if (filter === "verified") return isEffectivelyVerified(r);
      if (filter === "unverified") return isEffectivelyUnverified(r);
      if (filter === "rejected") return isEffectivelyRejected(r);
      return true;
    });
  }, [records, filter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);

  const pageRecords = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage]);

  useEffect(() => {
    if (page !== safePage) setPage(safePage);
  }, [page, safePage]);

  return (
    <>
      <PageHeader
        title="Verification Records"
        icon="shield-check"
        subtitle=""
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`rounded-full px-3 py-1.5 text-sm font-medium capitalize transition ${
                filter === f.key
                  ? "bg-[#0a66c2] text-white"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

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

      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
          <button type="button" onClick={load} className="ml-3 font-semibold underline">
            Retry
          </button>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <LoadingInline label="Loading verifications…" />
        ) : (
          <>
            <div className="table-scroll">
              <table className="w-full min-w-[52rem] border-collapse text-left">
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
                    <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500 sm:px-5">
                      Reviewed
                    </th>
                    <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500 sm:px-5">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pageRecords.map((record) => {
                    const status = resolveVerificationStatus(record);
                    const id = record.userId ?? record.id;
                    const expanded = String(expandedId) === String(id);
                    const name =
                      record.userName ?? record.username ?? record.email ?? "Unknown user";
                    const email = record.email ?? record.Email ?? "—";
                    const reviewed = formatDate(
                      record.reviewedAt ?? record.submittedAt
                    );

                    return (
                      <React.Fragment key={id}>
                        <tr className="data-grid-row">
                          <td className="px-4 py-3.5 sm:px-5">
                            <button
                              type="button"
                              onClick={() => openProfile(record)}
                              className="truncate text-left text-sm font-semibold text-[#0a66c2] underline-offset-2 hover:underline"
                            >
                              {name}
                            </button>
                          </td>
                          <td className="hidden px-4 py-3.5 text-sm text-slate-700 md:table-cell sm:px-5">
                            <span className="break-all">{email}</span>
                          </td>
                          <td className="px-4 py-3.5 text-sm text-slate-700 sm:px-5">
                            {roleLabel(record.role)}
                          </td>
                          <td className="px-4 py-3.5 sm:px-5">
                            <VerificationStatusBadge status={status} />
                          </td>
                          <td className="px-4 py-3.5 text-sm tabular-nums text-slate-600 sm:px-5">
                            {reviewed}
                          </td>
                          <td className="px-4 py-3.5 sm:px-5">
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => setDocsTarget(record)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-700"
                              >
                                <AppIcon name="file-text" size="xs" />
                                View Documents
                              </button>
                              {status === VERIFICATION_STATUS.REJECTED && (
                                <button
                                  type="button"
                                  onClick={() => setExpandedId(expanded ? null : id)}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                                >
                                  <AppIcon name="clock" size="xs" />
                                  {expanded ? "Hide" : "History"}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                        {expanded && (
                          <tr className="bg-slate-50/80">
                            <td colSpan={6} className="px-4 py-4 sm:px-5">
                              {record.rejectionReason && (
                                <p className="mb-3 text-sm text-slate-700">
                                  <span className="font-semibold">Latest reason: </span>
                                  {record.rejectionReason}
                                </p>
                              )}
                              <RejectionHistoryPanel userId={id} />
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}

                  {filtered.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-6 py-14 text-center">
                        <p className="text-sm font-semibold text-slate-800">
                          No records for this filter
                        </p>
                        <p className="mt-1 text-sm text-slate-500">
                          Try another status tab or refresh the list.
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
              totalItems={filtered.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
              itemLabel="records"
            />
          </>
        )}
      </div>

      {docsTarget && (
        <VerificationDocumentsModal
          userId={docsTarget.userId ?? docsTarget.id}
          seedProfile={docsTarget}
          userLabel={
            docsTarget.userName ?? docsTarget.username ?? docsTarget.email
          }
          onClose={() => setDocsTarget(null)}
        />
      )}
    </>
  );
}
