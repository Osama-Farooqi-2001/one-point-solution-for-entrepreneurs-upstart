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
  formatDate,
  matchesSearch,
} from "../../components/verification/verificationGridUtils";

const FILTERS = [
  { key: "all", label: "All", test: () => true },
  { key: "verified", label: "Verified", test: isEffectivelyVerified },
  { key: "unverified", label: "Unverified", test: isEffectivelyUnverified },
  { key: "rejected", label: "Rejected", test: isEffectivelyRejected },
];

const PAGE_SIZE = 10;

export default function VerificationAllView({ navigateToView }) {
  const [records, setRecords] = useState([]);
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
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
  }, [filter, search]);

  const filtered = useMemo(() => {
    const active = FILTERS.find((f) => f.key === filter) ?? FILTERS[0];
    return records.filter((r) => active.test(r) && matchesSearch(r, search));
  }, [records, filter, search]);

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

      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            aria-pressed={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${
              filter === f.key
                ? "bg-[#0a66c2] text-white"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {f.label}
          </button>
        ))}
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
        <GridToolbar
          title="Verification history"
          shown={filtered.length}
          total={records.length}
          search={search}
          onSearch={setSearch}
          onRefresh={load}
          refreshing={loading}
        />

        {loading ? (
          <LoadingInline label="Loading verifications…" />
        ) : (
          <>
            <div className="table-scroll">
              <table className="w-full min-w-[52rem] border-collapse text-left">
                <thead>
                  <tr className="data-grid-head border-b border-slate-200">
                    <th className={`${HEAD_CELL}`}>User</th>
                    <th className={`${HEAD_CELL}`}>Role</th>
                    <th className={`${HEAD_CELL}`}>Status</th>
                    <th className={`${HEAD_CELL}`}>Reviewed</th>
                    <th className={`${HEAD_CELL} text-right`}>Actions</th>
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
                          <td className={CELL}>
                            <UserCell name={name} email={email} onOpen={() => openProfile(record)} />
                          </td>
                          <td className={CELL}>
                            <RoleChip role={record.role} />
                          </td>
                          <td className={CELL}>
                            <VerificationStatusBadge status={status} />
                          </td>
                          <td className={`${CELL} whitespace-nowrap text-sm tabular-nums text-slate-600`}>
                            {reviewed}
                          </td>
                          <td className={CELL}>
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setDocsTarget(record)}
                                className={ACTION_BUTTON}
                              >
                                <AppIcon name="file-text" size="xs" />
                                Documents
                              </button>
                              {status === VERIFICATION_STATUS.REJECTED && (
                                <button
                                  type="button"
                                  onClick={() => setExpandedId(expanded ? null : id)}
                                  className={ACTION_BUTTON}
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
                            <td colSpan={5} className="px-4 py-4 sm:px-5">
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
                    <EmptyRow
                      colSpan={5}
                      icon="file-text"
                      title="No matching records"
                      hint="Try another filter, search or refresh the list."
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
