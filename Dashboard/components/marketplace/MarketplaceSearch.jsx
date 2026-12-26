import React, { useEffect, useMemo, useRef, useState } from "react";
import AppIcon from "../../../src/components/ui/AppIcon";
import { resolveMediaUrl } from "../../../src/utils/profileUtils";
import { formatPrice } from "./ProductCard";

const FALLBACK =
  "https://images.unsplash.com/photo-1560393464-5c69a73c5770?w=200&q=60";

const VARIANTS = {
  bottle: ["bottles", "bottel", "bottels"],
  bottles: ["bottle", "bottel", "bottels"],
  bottel: ["bottle", "bottles"],
  jar: ["jars"],
  jars: ["jar"],
  box: ["boxes"],
  boxes: ["box"],
  pack: ["packs", "package", "packages"],
  packs: ["pack"],
};

function expandToken(token) {
  const set = new Set([token]);
  (VARIANTS[token] || []).forEach((v) => set.add(v));
  if (token.length > 4 && token.endsWith("s") && !token.endsWith("ss")) {
    set.add(token.slice(0, -1));
  } else if (token.length > 3 && !token.endsWith("s")) {
    set.add(`${token}s`);
  }
  return [...set];
}

function tokenize(query) {
  return String(query || "")
    .toLowerCase()
    .trim()
    .split(/[\s,;/|\\]+/)
    .map((t) => t.replace(/^[\.\-_'"]+|[\.\-_'"]+$/g, ""))
    .filter((t) => t.length > 0)
    .slice(0, 8);
}

function fieldBlob(product) {
  return {
    name: String(product.name || "").toLowerCase(),
    category: String(product.category || "").toLowerCase(),
    vendor: String(product.vendorName || "").toLowerCase(),
    sku: String(product.sku || "").toLowerCase(),
    tags: String(product.tags || "").toLowerCase(),
    keywords: String(product.searchKeywords || "").toLowerCase(),
    unit: String(product.unitOfMeasure || "").toLowerCase(),
    short: String(product.shortDescription || "").toLowerCase(),
    desc: String(product.description || "").toLowerCase(),
  };
}

/** Primary catalog fields — description alone is never enough. */
function primaryHit(fields, variants) {
  return variants.some(
    (v) =>
      fields.name.includes(v) ||
      fields.category.includes(v) ||
      fields.sku.includes(v) ||
      fields.tags.includes(v) ||
      fields.keywords.includes(v) ||
      fields.unit.includes(v) ||
      fields.short.includes(v) ||
      fields.vendor.includes(v)
  );
}

function scoreProduct(product, query) {
  const tokens = tokenize(query);
  if (!tokens.length) return 0;

  const fields = fieldBlob(product);
  const phrase = tokens.join(" ");
  let score = 0;
  let matchedTokens = 0;

  if (fields.name === phrase) score += 120;
  else if (fields.name.startsWith(phrase)) score += 85;
  else if (fields.name.includes(phrase)) score += 55;

  for (const token of tokens) {
    const variants = expandToken(token);
    if (!primaryHit(fields, variants)) {
      // Weak description-only mentions do not count as a product match.
      continue;
    }
    matchedTokens += 1;

    if (variants.some((v) => fields.name === v)) score += 70;
    else if (variants.some((v) => fields.name.startsWith(v))) score += 50;
    else if (variants.some((v) => fields.name.includes(v))) score += 35;

    if (variants.some((v) => fields.category.includes(v))) score += 22;
    if (variants.some((v) => fields.sku.includes(v))) score += 28;
    if (variants.some((v) => fields.tags.includes(v) || fields.keywords.includes(v))) {
      score += 26;
    }
    if (variants.some((v) => fields.unit === v || fields.unit.includes(v))) score += 24;
    if (variants.some((v) => fields.short.includes(v))) score += 12;
    if (variants.some((v) => fields.vendor.includes(v))) score += 40;
    // Soft desc boost only after a primary hit already matched.
    if (variants.some((v) => fields.desc.includes(v))) score += 4;
  }

  if (matchedTokens === 0) return 0;
  // Require every query token to hit a primary field (ecommerce-style AND).
  if (matchedTokens < tokens.length) return 0;
  if (product.isBestSeller) score += 18;
  return score;
}

export function rankByRelevance(products, query) {
  const q = String(query || "").trim();
  if (!q) return products;
  return [...products]
    .map((p) => ({ p, score: scoreProduct(p, q) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.p.name.localeCompare(b.p.name))
    .map((x) => x.p);
}

export function productMatchesSearch(product, query) {
  const q = String(query || "").trim();
  if (!q) return true;
  return scoreProduct(product, q) > 0;
}

/**
 * Search input with product autocomplete (image + name + price).
 */
export default function MarketplaceSearch({
  value,
  onChange,
  products = [],
  onPick,
  placeholder = "Search products, brands, categories…",
}) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const wrapRef = useRef(null);
  const q = value.trim().toLowerCase();

  const suggestions = useMemo(() => {
    if (q.length < 1) return [];
    return rankByRelevance(products, value).slice(0, 20);
  }, [products, value, q]);

  useEffect(() => {
    const onDoc = (e) => {
      if (!wrapRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  useEffect(() => {
    setActiveIndex(-1);
  }, [value]);

  const commit = (product) => {
    if (product) {
      onPick?.(product);
      onChange(product.name);
    }
    setOpen(false);
  };

  const onKeyDown = (e) => {
    if (!open || !suggestions.length) {
      if (e.key === "Escape") setOpen(false);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, suggestions.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && activeIndex >= 0) {
      e.preventDefault();
      commit(suggestions[activeIndex]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    <div ref={wrapRef} className="relative min-w-0 flex-1">
      <AppIcon
        name="search"
        size="sm"
        className="pointer-events-none absolute left-3.5 top-1/2 z-10 -translate-y-1/2 text-slate-400"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={open && suggestions.length > 0}
        className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-11 pr-10 text-sm shadow-sm focus:border-[#0a66c2] focus:outline-none focus:ring-2 focus:ring-[#0a66c2]/20"
      />
      {value ? (
        <button
          type="button"
          onClick={() => {
            onChange("");
            setOpen(false);
          }}
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          aria-label="Clear search"
        >
          <AppIcon name="x" size="sm" />
        </button>
      ) : null}

      {open && suggestions.length > 0 ? (
        <ul
          role="listbox"
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 max-h-80 overflow-auto rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl"
        >
          {suggestions.map((p, idx) => {
            const thumb = resolveMediaUrl(p.images?.[0]) || FALLBACK;
            const price = p.salePrice && p.salePrice < p.price ? p.salePrice : p.price;
            const active = idx === activeIndex;
            return (
              <li key={p.id} role="option" aria-selected={active}>
                <button
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => commit(p)}
                  className={`flex w-full items-center gap-3 px-3 py-2.5 text-left transition ${
                    active ? "bg-sky-50" : "hover:bg-slate-50"
                  }`}
                >
                  <img
                    src={thumb}
                    alt=""
                    className="h-11 w-11 shrink-0 rounded-lg bg-slate-100 object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {p.name}
                      {p.isBestSeller ? (
                        <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800">
                          Best seller
                        </span>
                      ) : null}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {p.category}
                      {p.vendorName ? ` · ${p.vendorName}` : ""}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-bold tabular-nums text-slate-900">
                    {formatPrice(price)}
                  </p>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}

      {open && q.length >= 1 && suggestions.length === 0 ? (
        <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500 shadow-xl">
          No matches for “{value.trim()}”
        </div>
      ) : null}
    </div>
  );
}
