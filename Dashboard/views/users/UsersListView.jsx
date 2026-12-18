import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PageHeader from "../../components/common/PageHeader";
import { LoadingInline } from "../../../Constants/LoadingScreen";
import VerificationStatusBadge from "../../../src/components/ui/VerificationStatusBadge";
import ExportExcelButton from "../../../src/components/ui/ExportExcelButton";
import AppIcon from "../../../src/components/ui/AppIcon";
import ConfirmDialog from "../../../src/components/ui/ConfirmDialog";
import { useToast } from "../../../src/components/ui/ToastProvider";
import { VIEW_KEYS } from "../../constants/views";
import {
  loadUsers,
  loadRoleFilterOptions,
  setUserActiveStatus,
  exportUsersExcel,
  formatRoles,
  formatCnic,
  isExcludedSuperAdmin,
  toUserErrorMessage,
} from "./usersListApi";

const SEARCH_DEBOUNCE_MS = 400;
const PAGE_SIZE = 10;

const STATUS_OPTIONS = [
  { value: "stauts", label: "Stauts" },
  { value: "verified", label: "Verified" },
  { value: "rejected", label: "Rejected" },
  { value: "unverified", label: "Unverified" },
];

const GRID_COLUMNS = [
  "UserName",
  "Role",
  "Email Address",
  "CNIC",
  "Verification",
  "Active",
  "View Profile",
];

function normalizeStatusParam(value) {
  const key = String(value || "all").trim().toLowerCase();
  if (key === "verified" || key === "rejected" || key === "unverified") return key;
  return "all";
}

export default function UsersListView({
  onOpenProfile,
  onNavigate,
  navigateToView,
  viewParams,
}) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState(() =>
    normalizeStatusParam(viewParams?.status)
  );
  const [roleOptions, setRoleOptions] = useState([]);
  const [togglingId, setTogglingId] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [confirmUser, setConfirmUser] = useState(null);
  const [page, setPage] = useState(1);
  const { showToast } = useToast();
  const requestIdRef = useRef(0);

  useEffect(() => {
    setStatusFilter(normalizeStatusParam(viewParams?.status));
  }, [viewParams?.status]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;
    loadRoleFilterOptions().then((roles) => {
      if (!cancelled) setRoleOptions(roles);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshUsers = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError("");
    try {
      const list = await loadUsers({
        search: debouncedSearch,
        role: roleFilter,
        status: statusFilter,
      });
      if (requestId !== requestIdRef.current) return;
      // Hard exclude Super Admin in every case (search/filter/refresh).
      setUsers(list.filter((u) => !isExcludedSuperAdmin(u)));
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setUsers([]);
      setError(toUserErrorMessage(err, "Unable to load users. Please try again."));
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [debouncedSearch, roleFilter, statusFilter]);

  useEffect(() => {
    refreshUsers();
  }, [refreshUsers]);

  // Reset to first page whenever filters / search change.
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, roleFilter, statusFilter]);

  const gridUsers = useMemo(
    () => users.filter((u) => !isExcludedSuperAdmin(u)),
    [users]
  );

  const totalPages = Math.max(1, Math.ceil(gridUsers.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);

  const pageUsers = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return gridUsers.slice(start, start + PAGE_SIZE);
  }, [gridUsers, safePage]);

  const rangeStart = gridUsers.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(safePage * PAGE_SIZE, gridUsers.length);

  useEffect(() => {
    if (page !== safePage) setPage(safePage);
  }, [page, safePage]);

  function handleStatusChange(next) {
    const normalized = normalizeStatusParam(next);
    setStatusFilter(normalized);
    navigateToView?.(VIEW_KEYS.USERS, {
      ...(normalized !== "all" ? { status: normalized } : {}),
    });
  }

  function handleOpenProfile(user) {
    if (isExcludedSuperAdmin(user)) return;
    const userId = user.userId || user.id;
    if (!userId) return;
    onOpenProfile?.(VIEW_KEYS.ADMIN_USER_PROFILE, { userId });
  }

  function requestToggleActive(user) {
    if (isExcludedSuperAdmin(user)) return;
    const userId = user.userId || user.id;
    if (!userId || togglingId) return;
    setConfirmUser(user);
  }

  async function confirmToggleActive() {
    const user = confirmUser;
    if (!user) return;
    const userId = user.userId || user.id;
    const nextActive = !user.isActive;
    setConfirmUser(null);
    setTogglingId(userId);

    setUsers((prev) =>
      prev.map((u) =>
        String(u.id) === String(userId) ? { ...u, isActive: nextActive } : u
      )
    );

    try {
      await setUserActiveStatus(userId, nextActive);
      showToast({
        title: nextActive ? "User activated" : "User deactivated",
        description: user.username || user.email || undefined,
      });
      await refreshUsers();
    } catch (err) {
      setUsers((prev) =>
        prev.map((u) =>
          String(u.id) === String(userId) ? { ...u, isActive: user.isActive } : u
        )
      );
      showToast({
        title: "Could not update status",
        description: toUserErrorMessage(
          err,
          "Failed to update active status. Please try again."
        ),
        tone: "error",
      });
    } finally {
      setTogglingId(null);
    }
  }

  async function handleExport() {
    setExporting(true);
    try {
      await exportUsersExcel({
        search: debouncedSearch,
        role: roleFilter,
        status: statusFilter,
      });
      showToast({
        title: "Export ready",
        description: "Excel file downloaded successfully.",
      });
    } catch (err) {
      const status = err?.status || err?.response?.status;
      showToast({
        title: "Export failed",
        description:
          status === 401 || status === 403
            ? "You are not authorized to export users."
            : toUserErrorMessage(err, "Failed to export Excel. Please try again."),
        tone: "error",
      });
    } finally {
      setExporting(false);
    }
  }

  const confirmNextActive = confirmUser ? !confirmUser.isActive : false;

  return (
    <>
      <PageHeader
        title="Manage Users"
        icon="users"
        subtitle=""
      />

      <ConfirmDialog
        open={Boolean(confirmUser)}
        title={confirmNextActive ? "Activate user?" : "Deactivate user?"}
        message={`${confirmUser?.username || confirmUser?.email || "This user"} will be marked ${
          confirmNextActive ? "active" : "inactive"
        }.`}
        confirmLabel={confirmNextActive ? "Activate" : "Deactivate"}
        tone={confirmNextActive ? "default" : "danger"}
        busy={Boolean(togglingId)}
        onConfirm={confirmToggleActive}
        onCancel={() => setConfirmUser(null)}
      />

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50/80 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative min-w-[200px] max-w-md flex-1">
              <AppIcon
                name="search"
                size="sm"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search username, email, role..."
                className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-10 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                aria-label="Search users"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  aria-label="Clear search"
                >
                  <AppIcon name="x" size="xs" />
                </button>
              )}
            </div>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              aria-label="Filter by role"
            >
              <option value="all">All Roles</option>
              {roleOptions.map((role) => (
                <option key={role} value={role}>
                  {role.charAt(0).toUpperCase() + role.slice(1)}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => handleStatusChange(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              aria-label="Filter by verification status"
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <ExportExcelButton
              onClick={handleExport}
              disabled={loading || exporting}
              label={exporting ? "Exporting..." : "Export Excel"}
            />
            {onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate("/users/add")}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-500"
              >
                <AppIcon name="plus" size="sm" className="text-white" />
                Add User
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <LoadingInline label="Loading users…" />
        ) : error ? (
          <div className="p-10 text-center">
            <p className="text-sm text-red-600">{error}</p>
            <button
              type="button"
              onClick={refreshUsers}
              className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Retry
            </button>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="w-full min-w-[36rem] border-collapse lg:min-w-[980px]">
              <thead>
                <tr className="data-grid-head border-b border-slate-200">
                  {GRID_COLUMNS.map((column) => {
                    const hideOnSmall =
                      column === "Email Address"
                        ? "hidden md:table-cell"
                        : column === "CNIC"
                          ? "hidden lg:table-cell"
                          : "";
                    return (
                      <th
                        key={column}
                        className={`px-3 py-3 text-xs font-semibold uppercase tracking-wider text-slate-600 sm:px-4 sm:py-3.5 ${hideOnSmall} ${
                          column === "Active" || column === "View Profile"
                            ? "text-center"
                            : "text-left"
                        }`}
                      >
                        {column}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pageUsers.map((user) => {
                  const username = user.username || user.displayName || "—";
                  const busy = String(togglingId) === String(user.id);

                  return (
                    <tr key={user.id} className="data-grid-row">
                      <td className="px-3 py-3 text-sm font-semibold text-slate-900 sm:px-4 sm:py-3.5">
                        {username}
                      </td>

                      <td className="px-3 py-3 text-sm capitalize text-slate-700 sm:px-4 sm:py-3.5">
                        {formatRoles(user)}
                      </td>

                      <td className="hidden px-3 py-3 text-sm text-slate-700 md:table-cell sm:px-4 sm:py-3.5">
                        <span className="break-all">{user.email || "—"}</span>
                      </td>

                      <td className="hidden px-3 py-3 font-mono text-sm tabular-nums text-slate-700 lg:table-cell sm:px-4 sm:py-3.5">
                        {formatCnic(user)}
                      </td>

                      <td className="px-3 py-3 text-sm sm:px-4 sm:py-3.5">
                        <VerificationStatusBadge user={user} />
                      </td>

                      <td className="px-3 py-3 text-center sm:px-4 sm:py-3.5">
                        <input
                          type="checkbox"
                          checked={user.isActive !== false}
                          disabled={busy}
                          onChange={() => requestToggleActive(user)}
                          className="h-4 w-4 cursor-pointer rounded border-slate-300 text-blue-600 disabled:opacity-50"
                          aria-label={
                            user.isActive !== false
                              ? "Deactivate user"
                              : "Activate user"
                          }
                        />
                      </td>

                      <td className="px-3 py-3 text-center sm:px-4 sm:py-3.5">
                        <button
                          type="button"
                          onClick={() => handleOpenProfile(user)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 transition hover:border-blue-300 hover:text-blue-700 sm:px-3"
                        >
                          <AppIcon name="user" size="xs" />
                          <span className="hidden sm:inline">View Profile</span>
                          <span className="sm:hidden">View</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}

                {gridUsers.length === 0 && (
                  <tr>
                    <td
                      colSpan={GRID_COLUMNS.length}
                      className="px-6 py-12 text-center text-slate-500"
                    >
                      No users found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {!loading && !error && gridUsers.length > 0 ? (
          <div className="flex flex-col gap-3 border-t border-slate-200 bg-slate-50/80 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-600">
              Showing{" "}
              <span className="font-semibold text-slate-900">
                {rangeStart}–{rangeEnd}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-slate-900">{gridUsers.length}</span>
              {" · "}
              Page {safePage} of {totalPages}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex h-9 items-center justify-center rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex h-9 items-center justify-center rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </>
  );
}
