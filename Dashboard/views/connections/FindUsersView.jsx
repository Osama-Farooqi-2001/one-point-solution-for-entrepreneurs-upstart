import React, { useEffect, useMemo, useRef, useState } from "react";
import UserDirectoryCard from "../../components/users/UserDirectoryCard";
import { LoadingInline } from "../../../Constants/LoadingScreen";
import AppIcon from "../../../src/components/ui/AppIcon";
import { fetchUsers } from "../../../src/api/usersApi";
import {
  fetchSearchFilters,
  searchAutocomplete,
  searchServices,
} from "../../../src/api/searchApi";
import { fetchConnectionStatuses } from "../../../src/api/connectionsApi";
import { isUserVerified } from "../../../src/utils/profileUtils";
import { getCurrentUserId } from "../../../src/utils/connectionRules";
import { normalizeRole } from "../../constants/roles";
import { VIEW_KEYS } from "../../constants/views";
import { useToast } from "../../../src/components/ui/ToastProvider";

const ROLE_FILTERS = [
  { value: "all", label: "All roles", icon: "users" },
  { value: "entrepreneur", label: "Entrepreneurs", icon: "rocket" },
  { value: "mentor", label: "Mentors", icon: "graduation-cap" },
  { value: "vendor", label: "Vendors", icon: "store" },
  { value: "marketing", label: "Agencies", icon: "megaphone" },
  { value: "courier", label: "Couriers", icon: "truck" },
];

const VERIFICATION_FILTERS = [
  { value: "all", label: "All users", icon: "users" },
  { value: "verified", label: "Verified only", icon: "badge-check" },
  { value: "unverified", label: "Unverified", icon: "shield" },
];

const PROVIDER_ROLES = new Set(["mentor", "vendor", "marketing", "courier"]);

function matchReasonLabel(reasons) {
  const list = Array.isArray(reasons) ? reasons.map((r) => String(r).toLowerCase()) : [];
  if (list.some((r) => r.includes("exact-title") || r.includes("title"))) return "Name match";
  if (list.some((r) => r.includes("category"))) return "Category match";
  if (list.some((r) => r.includes("city"))) return "City match";
  if (list.some((r) => r.startsWith("fuzzy"))) return "Close match";
  return "";
}

function FilterDropdown({
  label,
  value,
  options,
  onChange,
  active = false,
  alignRight = false,
  className = "",
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const selected = options.find((opt) => opt.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={`relative z-20 ${open ? "z-50" : ""} ${className}`}>
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((v) => !v)}
        className={`group inline-flex h-11 w-full min-w-0 items-center gap-2.5 rounded-xl border-0 bg-white px-3.5 text-left shadow-sm outline-none transition hover:shadow-md focus-visible:ring-2 focus-visible:ring-white/90 xl:w-auto xl:min-w-[10rem] xl:max-w-[13rem] ${
          open || active ? "shadow-md" : ""
        }`}
      >
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg sm:max-md:hidden ${
            active || open
              ? "bg-[#e8f1fb] text-[#0a66c2]"
              : "bg-slate-100 text-slate-500 group-hover:bg-slate-200/70"
          }`}
        >
          <AppIcon name={selected?.icon ?? "filter"} size="sm" />
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-800">
          {selected?.label}
        </span>
        <AppIcon
          name="chevron-down"
          size="sm"
          className={`shrink-0 text-slate-400 transition duration-200 ${
            open ? "rotate-180 text-[#0a66c2]" : ""
          }`}
        />
      </button>

      {open ? (
        <div
          role="listbox"
          aria-label={label}
          className={`absolute left-0 top-[calc(100%+0.5rem)] z-50 w-[max(100%,14rem)] overflow-hidden rounded-2xl border border-slate-100 bg-white py-1.5 shadow-xl ${
            alignRight ? "sm:left-auto sm:right-0" : ""
          }`}
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange?.(opt.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center gap-2.5 px-3 py-2.5 text-left text-sm outline-none transition ${
                  isSelected
                    ? "bg-[#e8f1fb] font-semibold text-[#0a66c2]"
                    : "font-medium text-slate-700 hover:bg-slate-50"
                }`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                    isSelected
                      ? "bg-[#0a66c2] text-white"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  <AppIcon name={opt.icon ?? "filter"} size="sm" />
                </span>
                <span className="min-w-0 flex-1 truncate">{opt.label}</span>
                {isSelected ? (
                  <AppIcon
                    name="circle-check"
                    size="sm"
                    className="shrink-0 text-[#0a66c2]"
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function flattenSearchable(value) {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value)) {
    return value.map(flattenSearchable).filter(Boolean).join(" ");
  }
  if (typeof value === "object") {
    return [
      value.name,
      value.title,
      value.productName,
      value.category,
      value.niche,
      value.description,
      value.tag,
    ]
      .map(flattenSearchable)
      .filter(Boolean)
      .join(" ");
  }
  return "";
}

function buildSearchBlob(user) {
  return [
    user.username,
    user.displayName,
    user.fullName,
    user.name,
    user.email,
    user.bio,
    user.headline,
    user.tagline,
    user.category,
    user.domain,
    user.primaryCategory,
    user.specialty,
    user.businessName,
    user.companyName,
    user.brandName,
    user.storeName,
    user.city,
    user.location,
    flattenSearchable(user.niches),
    flattenSearchable(user.tags),
    flattenSearchable(user.skills),
    flattenSearchable(user.specializations),
    flattenSearchable(user.categories),
    flattenSearchable(user.products),
    flattenSearchable(user.productNames),
    flattenSearchable(user.services),
    flattenSearchable(user.servicesOffered),
    flattenSearchable(user.offerings),
    flattenSearchable(user.catalog),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function isCurrentUser(user, currentUserId, currentUsername, currentEmail) {
  const id = String(user.id ?? user.userId ?? user.UserId ?? "").trim();
  if (currentUserId && id && id === currentUserId) return true;

  const username = String(user.username ?? "").trim().toLowerCase();
  if (currentUsername && username && username === currentUsername) return true;

  const email = String(user.email ?? "").trim().toLowerCase();
  if (currentEmail && email && email === currentEmail) return true;

  return false;
}

export default function FindUsersView({
  onOpenProfile,
  navigateToView,
  initialRoleFilter = "all",
  pageTitle = "Discover",
}) {
  const { showToast } = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState(initialRoleFilter || "all");
  const [verification, setVerification] = useState("all");
  const [category, setCategory] = useState("all");
  const [categoryOptions, setCategoryOptions] = useState([
    { value: "all", label: "All categories", icon: "filter" },
  ]);
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [usedFallback, setUsedFallback] = useState(false);
  const [statusByUserId, setStatusByUserId] = useState({});
  const searchBoxRef = useRef(null);
  const lockRole = Boolean(initialRoleFilter && initialRoleFilter !== "all");

  const currentUserId = String(getCurrentUserId() || localStorage.getItem("userId") || "").trim();
  const currentUsername = String(localStorage.getItem("username") || "")
    .replace(/"/g, "")
    .trim()
    .toLowerCase();
  const currentEmail = String(localStorage.getItem("email") || "")
    .trim()
    .toLowerCase();

  useEffect(() => {
    setRoleFilter(initialRoleFilter || "all");
  }, [initialRoleFilter]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const onDoc = (e) => {
      if (!searchBoxRef.current?.contains(e.target)) setShowSuggestions(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const roleForFilters = roleFilter === "all" || roleFilter === "entrepreneur" ? "" : roleFilter;
    fetchSearchFilters(roleForFilters)
      .then((filters) => {
        if (cancelled) return;
        const categories = filters?.categories ?? filters?.Categories ?? [];
        setCategoryOptions([
          { value: "all", label: "All categories", icon: "filter" },
          ...categories.map((name) => ({
            value: String(name),
            label: String(name),
            icon: "filter",
          })),
        ]);
      })
      .catch(() => {
        if (!cancelled) {
          setCategoryOptions([{ value: "all", label: "All categories", icon: "filter" }]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [roleFilter]);

  useEffect(() => {
    if (debouncedSearch.length < 2 || roleFilter === "entrepreneur") {
      setSuggestions([]);
      return undefined;
    }
    let cancelled = false;
    const role = roleFilter === "all" ? "" : roleFilter;
    searchAutocomplete(debouncedSearch, role, category === "all" ? "" : category)
      .then((rows) => {
        if (!cancelled) setSuggestions(Array.isArray(rows) ? rows.slice(0, 8) : []);
      })
      .catch(() => {
        if (!cancelled) setSuggestions([]);
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, roleFilter, category]);

  const directoryUsers = useMemo(
    () =>
      users.filter((user) => {
        const role = normalizeRole(user.role);
        if (role === "admin" || role === "superadmin") return false;
        if (isCurrentUser(user, currentUserId, currentUsername, currentEmail)) return false;
        return true;
      }),
    [users, currentUserId, currentUsername, currentEmail]
  );

  useEffect(() => {
    let cancelled = false;
    const q = debouncedSearch;
    const selectedCategory = category === "all" ? "" : category;

    async function loadDirectoryFallback() {
      const data = await fetchUsers();
      if (cancelled) return;
      setUsers(data);
      setUsedFallback(true);
    }

    async function loadEntrepreneurs(query) {
      const data = await fetchUsers();
      const qLower = query.toLowerCase();
      return data.filter((user) => {
        const role = normalizeRole(user.role);
        if (role !== "entrepreneur" && role !== "user") return false;
        if (!qLower) return true;
        return buildSearchBlob(user).includes(qLower);
      });
    }

    async function loadRanked() {
      setLoading(true);
      setUsedFallback(false);
      try {
        if (roleFilter === "entrepreneur") {
          const entrepreneurs = await loadEntrepreneurs(q);
          if (!cancelled) setUsers(entrepreneurs);
          return;
        }

        const type = PROVIDER_ROLES.has(roleFilter) ? roleFilter : "";
        const ranked = await searchServices({
          query: q,
          type,
          category: selectedCategory,
        });
        if (cancelled) return;

        if (roleFilter === "all" && !selectedCategory) {
          const entrepreneurs = await loadEntrepreneurs(q);
          setUsers([...ranked, ...entrepreneurs]);
        } else {
          setUsers(ranked);
        }
      } catch (err) {
        try {
          await loadDirectoryFallback();
        } catch (fallbackErr) {
          if (!cancelled) {
            setUsers([]);
            showToast({
              title: "Could not load directory",
              description: fallbackErr?.message || err?.message || "Please try again.",
              tone: "error",
            });
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadRanked();
    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, roleFilter, category, showToast]);

  useEffect(() => {
    const ids = directoryUsers
      .map((user) => String(user.id ?? user.userId ?? "").trim())
      .filter(Boolean)
      .slice(0, 100);
    if (!ids.length) {
      setStatusByUserId({});
      return undefined;
    }
    let cancelled = false;
    fetchConnectionStatuses(ids)
      .then((map) => {
        if (!cancelled) setStatusByUserId(map || {});
      })
      .catch(() => {
        if (!cancelled) setStatusByUserId({});
      });
    return () => {
      cancelled = true;
    };
  }, [directoryUsers]);

  const filtered = useMemo(() => {
    const q = debouncedSearch.toLowerCase();
    return directoryUsers.filter((user) => {
      const role = normalizeRole(user.role);
      const matchesRole = roleFilter === "all" || role === roleFilter;
      const verified = isUserVerified(user);
      const matchesVerification =
        verification === "all" ||
        (verification === "verified" && verified) ||
        (verification === "unverified" && !verified);

      const needsLocalSearch = usedFallback || roleFilter === "entrepreneur";
      const matchesSearch = !needsLocalSearch || !q || buildSearchBlob(user).includes(q);

      const matchesCategory =
        category === "all" ||
        !usedFallback ||
        String(user.category ?? user.primaryCategory ?? "")
          .toLowerCase()
          .includes(category.toLowerCase());

      return matchesRole && matchesVerification && matchesSearch && matchesCategory;
    });
  }, [directoryUsers, debouncedSearch, roleFilter, verification, usedFallback, category]);

  const openProfile = (user) => {
    const userId = user.id ?? user.userId;
    onOpenProfile?.(VIEW_KEYS.PUBLIC_PROFILE, { userId });
  };

  const openMessage = (user) => {
    const userId = String(user.id ?? user.userId ?? "").trim();
    const status = statusByUserId[userId];
    if (!status?.isConnected && !status?.connected) {
      showToast({
        title: "Connect first",
        description: "You can message this user after you are connected.",
        tone: "error",
      });
      return;
    }
    navigateToView?.(VIEW_KEYS.MESSAGES, {
      userId,
      name: user.displayName ?? user.username,
    });
  };

  const pickSuggestion = (item) => {
    const label = item.label ?? item.userName ?? item.displayName ?? "";
    setSearch(label);
    setDebouncedSearch(label.trim());
    setShowSuggestions(false);
    if (item.userId && onOpenProfile) {
      onOpenProfile(VIEW_KEYS.PUBLIC_PROFILE, { userId: item.userId });
    }
  };

  const clearFilters = () => {
    if (!lockRole) setRoleFilter("all");
    setVerification("all");
    setCategory("all");
    setSearch("");
    setDebouncedSearch("");
    setSuggestions([]);
  };

  const hasActiveFilters =
    (!lockRole && roleFilter !== "all") ||
    verification !== "all" ||
    category !== "all" ||
    Boolean(search.trim());

  return (
    <div className="mx-auto max-w-[1400px]">
      <h1 className="mb-4 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
        {pageTitle}
      </h1>

      <div className="relative z-10 mb-5 rounded-2xl bg-gradient-to-r from-[#004182] via-[#0a66c2] to-[#378fe9] p-3 shadow-md sm:p-4">
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
          <div className="absolute -right-8 -top-10 h-28 w-28 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-10 left-1/4 h-24 w-24 rounded-full bg-cyan-300/20 blur-2xl" />
        </div>

        <div className="relative flex flex-col gap-2.5 xl:flex-row xl:items-center">
          <div
            ref={searchBoxRef}
            className="relative w-full min-w-0 xl:w-auto xl:flex-1"
          >
            <AppIcon
              name="search"
              size="sm"
              className="pointer-events-none absolute left-3.5 top-1/2 z-10 -translate-y-1/2 text-[#0a66c2]"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setShowSuggestions(true);
              }}
              onFocus={() => setShowSuggestions(true)}
              aria-label="Search directory"
              placeholder="Search by name, category, city, or package"
              className="h-11 w-full rounded-xl border-0 bg-white py-2 pl-10 pr-3 text-sm font-medium text-slate-900 shadow-sm outline-none transition focus-visible:ring-2 focus-visible:ring-white/90"
            />
            {showSuggestions && suggestions.length > 0 ? (
              <ul className="absolute left-0 right-0 top-[calc(100%+0.4rem)] z-50 overflow-hidden rounded-xl border border-slate-100 bg-white py-1 shadow-xl">
                {suggestions.map((item, idx) => (
                  <li key={item.userId || item.id || `${item.label}-${idx}`}>
                    <button
                      type="button"
                      onClick={() => pickSuggestion(item)}
                      className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50"
                    >
                      <span className="truncate font-semibold text-slate-800">
                        {item.label || item.userName || "Suggestion"}
                      </span>
                      <span className="shrink-0 text-xs capitalize text-slate-400">
                        {item.matchType || item.role || item.category || ""}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <div className="grid min-w-0 grid-cols-1 gap-2.5 sm:flex sm:items-center xl:shrink-0">
            {!lockRole ? (
              <FilterDropdown
                label="Role"
                value={roleFilter}
                options={ROLE_FILTERS}
                onChange={setRoleFilter}
                active={roleFilter !== "all"}
                className="w-full min-w-0 sm:w-auto sm:flex-1 xl:flex-none"
              />
            ) : null}

            {roleFilter !== "entrepreneur" ? (
              <FilterDropdown
                label="Category"
                value={category}
                options={categoryOptions}
                onChange={setCategory}
                active={category !== "all"}
                className="w-full min-w-0 sm:w-auto sm:flex-1 xl:flex-none"
              />
            ) : null}

            <FilterDropdown
              label="Verification"
              value={verification}
              options={VERIFICATION_FILTERS}
              onChange={setVerification}
              active={verification !== "all"}
              alignRight
              className="w-full min-w-0 sm:w-auto sm:flex-1 xl:flex-none"
            />

            {hasActiveFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex h-11 w-full shrink-0 items-center justify-center gap-1.5 rounded-xl border border-white/35 bg-white/15 px-3.5 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/25 sm:w-auto"
              >
                <AppIcon name="x" size="sm" />
                Clear
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {loading ? (
        <LoadingInline label="Loading directory…" />
      ) : (
        <>
          <div className="mb-4 flex items-center justify-between gap-3">
            <p className="text-sm text-slate-600">
              <span className="font-semibold text-slate-900">
                {filtered.length.toLocaleString()}
              </span>{" "}
              {filtered.length === 1 ? "profile" : "profiles"}
              {roleFilter !== "all" ? (
                <span className="text-slate-400">
                  {" "}
                  ·{" "}
                  {ROLE_FILTERS.find((r) => r.value === roleFilter)?.label}
                </span>
              ) : null}
              {usedFallback ? (
                <span className="text-slate-400"> · Directory fallback</span>
              ) : null}
            </p>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <AppIcon name="search" size="md" />
              </div>
              <p className="text-base font-semibold text-slate-900">
                No profiles match
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Try another filter or clear your search.
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-5 rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {filtered.map((user) => {
                const id = String(user.id ?? user.userId ?? "").trim();
                const hint = matchReasonLabel(user.matchReasons);
                return (
                  <div key={id || user.email} className="min-w-0">
                    <UserDirectoryCard
                      user={user}
                      connectionStatus={statusByUserId[id] ?? null}
                      onViewProfile={openProfile}
                      onMessage={openMessage}
                    />
                    {hint ? (
                      <p className="mt-1 px-1 text-[11px] font-semibold uppercase tracking-wide text-[#0a66c2]">
                        {hint}
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
