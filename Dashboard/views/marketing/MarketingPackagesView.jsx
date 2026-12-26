import React, { useCallback, useEffect, useMemo, useState } from "react";
import PageHeader from "../../components/common/PageHeader";
import { LoadingInline } from "../../../Constants/LoadingScreen";
import UserAvatar from "../../../src/components/ui/UserAvatar";
import RequestQuoteModal from "../../components/inquiries/RequestQuoteModal";
import { discoverServicePackages } from "../../../src/api/serviceDiscoveryApi";
import { VIEW_KEYS } from "../../constants/views";
import { normalizeRole, ROLES } from "../../constants/roles";

const CATEGORY_CHIPS = [
  { value: "", label: "All" },
  { value: "branding", label: "Branding" },
  { value: "logo", label: "Logo" },
];

function formatMoney(amount, currency = "PKR") {
  const n = Number(amount);
  if (!Number.isFinite(n)) return "—";
  return `${currency} ${n.toLocaleString("en-PK", { maximumFractionDigits: 2 })}`;
}

function matchesCategory(pkg, category) {
  if (!category) return true;
  const hay = `${pkg.category || ""} ${pkg.packageName || ""} ${pkg.shortDescription || ""}`.toLowerCase();
  return hay.includes(category);
}

export default function MarketingPackagesView({
  onOpenProfile,
  currentUserRole,
  navigateToView,
}) {
  const viewerRole = normalizeRole(currentUserRole);
  const canSelect =
    viewerRole === ROLES.ENTREPRENEUR || viewerRole === ROLES.USER || viewerRole === "user";

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [catalog, setCatalog] = useState([]);
  const [catalogMeta, setCatalogMeta] = useState({ total: 0, noResultsMessage: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [quotePkg, setQuotePkg] = useState(null);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await discoverServicePackages({
        serviceType: "Marketing",
        search: search.trim() || undefined,
        take: 80,
      });
      setCatalog(result.items || []);
      setCatalogMeta({
        total: result.total,
        noResultsMessage: result.noResultsMessage,
      });
    } catch (err) {
      setCatalog([]);
      setCatalogMeta({ total: 0, noResultsMessage: null });
      setError(err?.message || "Unable to load marketing packages.");
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const visible = useMemo(
    () => catalog.filter((pkg) => matchesCategory(pkg, category)),
    [catalog, category]
  );

  return (
    <div>
      <PageHeader
        title="Marketing packages"
        icon="megaphone"
        subtitle="Browse branding and logo packages, then select one to request a quote."
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        <div className="flex flex-wrap gap-2">
          {CATEGORY_CHIPS.map((chip) => (
            <button
              key={chip.value || "all"}
              type="button"
              onClick={() => setCategory(chip.value)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${
                category === chip.value
                  ? "bg-slate-900 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search marketing packages…"
          className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none ring-[#0a66c2] focus:ring-2"
        />
      </div>

      {loading ? (
        <LoadingInline label="Loading packages…" />
      ) : error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-500">
          {catalogMeta.noResultsMessage || "No marketing packages available yet."}
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((pkg) => (
            <li
              key={pkg.packageKey}
              className="flex h-full min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-start gap-3">
                <UserAvatar
                  user={{
                    fullName: pkg.providerName,
                    profileImageUrl: pkg.providerImageUrl,
                  }}
                  name={pkg.providerName}
                  size="md"
                  shape="circle"
                  showVerifiedBadge={false}
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">{pkg.packageName}</p>
                  <button
                    type="button"
                    className="truncate text-xs font-medium text-[#0a66c2] hover:underline"
                    onClick={() => {
                      if (pkg.providerUserId) {
                        onOpenProfile?.(VIEW_KEYS.PUBLIC_PROFILE, {
                          userId: pkg.providerUserId,
                        });
                      }
                    }}
                  >
                    {pkg.providerName}
                  </button>
                </div>
              </div>
              {pkg.shortDescription ? (
                <p className="mt-2 line-clamp-3 text-xs text-slate-500">{pkg.shortDescription}</p>
              ) : null}
              <p className="mt-3 text-base font-semibold text-slate-900">
                {formatMoney(pkg.price, pkg.currency)}
                {pkg.priceUnit ? (
                  <span className="ml-1 text-xs font-medium text-slate-500">/ {pkg.priceUnit}</span>
                ) : null}
              </p>
              {pkg.category ? (
                <p className="mt-1 text-xs capitalize text-slate-500">{pkg.category}</p>
              ) : null}
              {canSelect ? (
                <button
                  type="button"
                  onClick={() => setQuotePkg(pkg)}
                  className="mt-4 inline-flex h-9 items-center justify-center rounded-xl bg-[#0a66c2] px-3 text-sm font-semibold text-white hover:bg-[#004182]"
                >
                  Select
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <RequestQuoteModal
        open={Boolean(quotePkg)}
        onClose={() => setQuotePkg(null)}
        provider={{
          userId: quotePkg?.providerUserId,
          displayName: quotePkg?.providerName,
        }}
        initialSubject={quotePkg ? `Quote for ${quotePkg.packageName}` : ""}
        initialMessage={
          quotePkg
            ? `I would like a quote for the package "${quotePkg.packageName}".`
            : ""
        }
        initialCategory="Pricing"
        intent="pricing"
        onSent={(inquiry) => {
          setQuotePkg(null);
          navigateToView?.(VIEW_KEYS.MESSAGES, {
            inquiryId: inquiry?.inquiryId,
            filter: "deal",
          });
        }}
      />
    </div>
  );
}
