import React, { useEffect, useMemo, useState } from "react";
import PageHeader from "../../components/common/PageHeader";
import TablePagination from "../../components/common/TablePagination";
import AppIcon from "../../../src/components/ui/AppIcon";
import ConfirmDialog from "../../../src/components/ui/ConfirmDialog";
import { LoadingInline } from "../../../Constants/LoadingScreen";
import {
  GridToolbar,
  RoleChip,
  StatTiles,
} from "../../components/verification/VerificationGridParts";
import { archiveService, fetchAdminServices } from "../../../src/api/servicesApi";

const PAGE_SIZE = 8;

const ROLE_TILES = [
  { key: "all", label: "All providers", icon: "users" },
  { key: "mentor", label: "Mentors", icon: "graduation-cap" },
  { key: "marketing", label: "Marketing", icon: "megaphone" },
  { key: "courier", label: "Courier", icon: "truck" },
];

const roleKey = (role) => String(role || "").toLowerCase();

const formatPrice = (price) => Number(price || 0).toLocaleString();

function statusOf(item) {
  if (!item.isActive) return { label: "Archived", tone: "bg-slate-100 text-slate-600" };
  if (item.savedAsDraft) return { label: "Draft", tone: "bg-amber-50 text-amber-800" };
  return { label: "Active", tone: "bg-emerald-50 text-emerald-700" };
}

/** One entry per provider, with their packages from cheapest to dearest. */
function groupByProvider(items) {
  const groups = new Map();
  for (const item of items) {
    const key = `${item.ownerId ?? item.ownerName}|${roleKey(item.role)}`;
    if (!groups.has(key)) {
      groups.set(key, { key, name: item.ownerName || "Unknown provider", role: item.role, packages: [] });
    }
    groups.get(key).packages.push(item);
  }
  for (const group of groups.values()) {
    group.packages.sort((a, b) => Number(a.price) - Number(b.price));
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name));
}

function PackageCard({ item, onArchive }) {
  const status = statusOf(item);
  return (
    <div
      className={`flex flex-col rounded-xl border border-slate-200 bg-white p-4 transition hover:border-blue-300 ${
        item.isActive ? "" : "opacity-60"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 break-words text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
          {item.title}
        </p>
        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${status.tone}`}>
          {status.label}
        </span>
      </div>
      <p className="mt-2 flex items-baseline gap-1">
        <span className="text-xs font-semibold text-slate-500">PKR</span>
        <span className="text-2xl font-semibold tabular-nums tracking-tight text-slate-900">
          {formatPrice(item.price)}
        </span>
      </p>
      {item.isActive ? (
        <button
          type="button"
          onClick={() => onArchive(item.id)}
          className="mt-3 self-start text-xs font-semibold text-rose-600 hover:underline"
        >
          Archive
        </button>
      ) : null}
    </div>
  );
}

export default function AdminServiceOfferingsView() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pendingId, setPendingId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [role, setRole] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  async function load() {
    setLoading(true);
    setError("");
    try {
      setItems(await fetchAdminServices());
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to load offerings.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function confirmArchive() {
    if (!pendingId) return;
    setBusy(true);
    try {
      await archiveService(pendingId);
      setPendingId(null);
      await load();
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Archive failed.");
    } finally {
      setBusy(false);
    }
  }

  const providers = useMemo(() => groupByProvider(items), [items]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return providers.filter(
      (p) =>
        (role === "all" || roleKey(p.role) === role) &&
        (!needle ||
          p.name.toLowerCase().includes(needle) ||
          p.packages.some((item) => String(item.title || "").toLowerCase().includes(needle)))
    );
  }, [providers, role, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const pageProviders = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div>
      <PageHeader
        title="Service offerings"
        icon="package"
        subtitle="Review and archive mentor, marketing, and courier packages."
      />
      {error ? (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      <StatTiles
        value={role}
        onChange={(key) => {
          setRole(key);
          setPage(1);
        }}
        tiles={ROLE_TILES.map((tile) => ({
          ...tile,
          count: providers.filter((p) => tile.key === "all" || roleKey(p.role) === tile.key).length,
        }))}
      />

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <GridToolbar
          title="Providers and packages"
          shown={filtered.length}
          total={providers.length}
          search={search}
          onSearch={(value) => {
            setSearch(value);
            setPage(1);
          }}
          onRefresh={load}
          refreshing={loading}
          placeholder="Search provider or package"
        />

        {loading ? (
          <LoadingInline label="Loading offerings…" />
        ) : filtered.length === 0 ? (
          <div className="px-6 py-14 text-center text-sm text-slate-500">No offerings found.</div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {pageProviders.map((provider) => (
              <li key={provider.key} className="flex flex-col gap-4 p-4 sm:p-5 xl:flex-row">
                <div className="flex items-center gap-3 xl:w-60 xl:shrink-0 xl:self-start xl:pt-2">
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#e8f1fb] text-[#0a66c2]">
                    <AppIcon name="user" size="md" />
                  </span>
                  <div className="min-w-0">
                    <p className="mb-1 break-words text-sm font-semibold text-slate-900">{provider.name}</p>
                    <RoleChip role={provider.role} />
                  </div>
                </div>
                <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-3">
                  {provider.packages.map((item) => (
                    <PackageCard key={item.id} item={item} onArchive={setPendingId} />
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}

        {!loading ? (
          <TablePagination
            page={safePage}
            totalPages={totalPages}
            totalItems={filtered.length}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
            itemLabel="providers"
          />
        ) : null}
      </div>

      <ConfirmDialog
        open={pendingId != null}
        title="Archive offering?"
        message="This hides the package from search and public profiles. It does not hard-delete the row."
        confirmLabel="Archive"
        tone="danger"
        busy={busy}
        onCancel={() => setPendingId(null)}
        onConfirm={confirmArchive}
      />
    </div>
  );
}
