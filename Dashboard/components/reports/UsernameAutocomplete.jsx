import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { fetchAdminUsers } from "../../../src/api/adminApi";

function roleFromLabel(label) {
  const value = String(label || "").toLowerCase();
  if (value.includes("vendor")) return "Vendor";
  if (value.includes("mentor")) return "Mentor";
  return "";
}

function matchesQuery(user, query) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return true;
  const blob = [
    user.username,
    user.userName,
    user.displayName,
    user.fullName,
    user.email,
    user.firstName,
    user.lastName,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return blob.includes(q);
}

function usernameOf(user) {
  return String(user?.username || user?.userName || "").trim();
}

/**
 * Username search with live suggestions for report filters.
 */
export default function UsernameAutocomplete({
  label = "Username",
  value = "",
  onChange,
  placeholder = "amna.salman",
  disabled = false,
  expectedRole = "",
}) {
  const listId = useId();
  const rootRef = useRef(null);
  const requestRef = useRef(0);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [options, setOptions] = useState([]);

  const role = expectedRole || roleFromLabel(label);

  useEffect(() => {
    const onDoc = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  useEffect(() => {
    if (disabled) {
      setOptions([]);
      setOpen(false);
      return undefined;
    }

    const query = String(value || "").trim();
    if (query.length < 1) {
      setOptions([]);
      setLoading(false);
      return undefined;
    }

    const requestId = ++requestRef.current;
    setLoading(true);
    const timer = window.setTimeout(() => {
      fetchAdminUsers({ search: query, role: role || "all", pageSize: 20 })
        .then((users) => {
          if (requestId !== requestRef.current) return;
          const next = (Array.isArray(users) ? users : [])
            .filter((user) => usernameOf(user))
            .filter((user) => matchesQuery(user, query))
            .slice(0, 8);
          setOptions(next);
          setActiveIndex(next.length ? 0 : -1);
        })
        .catch(() => {
          if (requestId !== requestRef.current) return;
          setOptions([]);
          setActiveIndex(-1);
        })
        .finally(() => {
          if (requestId === requestRef.current) setLoading(false);
        });
    }, 220);

    return () => {
      window.clearTimeout(timer);
    };
  }, [disabled, role, value]);

  const visible = useMemo(
    () => open && !disabled && String(value || "").trim().length > 0,
    [disabled, open, value]
  );

  const choose = (user) => {
    const username = usernameOf(user);
    if (!username) return;
    onChange?.(username);
    setOpen(false);
    setActiveIndex(-1);
  };

  const onKeyDown = (event) => {
    if (!visible || options.length === 0) {
      if (event.key === "Escape") setOpen(false);
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % options.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => (index <= 0 ? options.length - 1 : index - 1));
    } else if (event.key === "Enter" && activeIndex >= 0) {
      event.preventDefault();
      choose(options[activeIndex]);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <label className="relative block text-sm" ref={rootRef}>
      <span className="mb-1 block font-medium text-slate-700">{label}</span>
      <input
        type="text"
        value={value || ""}
        disabled={disabled}
        readOnly={disabled}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={visible && options.length > 0}
        aria-controls={listId}
        onFocus={() => {
          if (!disabled) setOpen(true);
        }}
        onChange={(event) => {
          onChange?.(event.target.value);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 placeholder:text-slate-400 read-only:bg-slate-50 disabled:bg-slate-50"
      />

      {visible ? (
        <ul
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 top-[calc(100%+4px)] z-40 max-h-64 overflow-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl"
        >
          {loading ? (
            <li className="px-3 py-2 text-sm text-slate-500">Searching…</li>
          ) : options.length === 0 ? (
            <li className="px-3 py-2 text-sm text-slate-500">No matching users</li>
          ) : (
            options.map((user, index) => {
              const username = usernameOf(user);
              const name =
                user.displayName ||
                user.fullName ||
                [user.firstName, user.lastName].filter(Boolean).join(" ") ||
                username;
              const active = index === activeIndex;
              return (
                <li key={user.userId || user.id || username} role="option" aria-selected={active}>
                  <button
                    type="button"
                    className={`flex w-full flex-col px-3 py-2 text-left transition ${
                      active ? "bg-sky-50" : "hover:bg-slate-50"
                    }`}
                    onMouseEnter={() => setActiveIndex(index)}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => choose(user)}
                  >
                    <span className="text-sm font-semibold text-slate-900">{username}</span>
                    <span className="truncate text-xs text-slate-500">
                      {name}
                      {user.role ? ` · ${user.role}` : ""}
                      {user.email ? ` · ${user.email}` : ""}
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      ) : null}
    </label>
  );
}
