import React, { useEffect, useState } from "react";
import AppIcon from "../../src/components/ui/AppIcon";
import { VIEW_KEYS } from "../constants/views";
import { getLaunchTiles } from "../constants/dashboardContent";
import API from "../../src/api/api";
import { fetchUserReport, fetchBookingReport } from "../../src/api/adminApi";
import { fetchOrdersForPaymentReview } from "../../src/api/ordersApi";
import { fetchLowStockProducts } from "../../src/api/vendorProductsApi";
import { fetchMarketplaceProducts } from "../../src/api/marketplaceApi";
import { normalizeList } from "../../src/api/apiUtils";
import { usePlatformTheme } from "../components/theme/ThemeProvider";

const LAUNCH_ACCENTS = {
  blue: "dash-launch-tile--blue",
  navy: "dash-launch-tile--navy",
  slate: "dash-launch-tile--slate",
  amber: "dash-launch-tile--amber",
  teal: "dash-launch-tile--teal",
  sky: "dash-launch-tile--sky",
  emerald: "dash-launch-tile--emerald",
  indigo: "dash-launch-tile--indigo",
  cyan: "dash-launch-tile--cyan",
  rose: "dash-launch-tile--rose",
};

function fmt(value, fallback = "0") {
  if (value === null || value === undefined) return fallback;
  if (typeof value === "number") return value.toLocaleString();
  return String(value);
}

function CounterButton({ label, value, icon, onClick, tone = "text-slate-900" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-end justify-between gap-3 border-b border-slate-100 pb-3 text-left transition last:border-0 last:pb-0 hover:opacity-80"
    >
      <span className="inline-flex items-center gap-2 text-sm text-slate-500">
        <AppIcon name={icon} size="xs" className="text-slate-400" />
        {label}
      </span>
      <span className={`text-2xl font-semibold tabular-nums ${tone}`}>{fmt(value)}</span>
    </button>
  );
}

function RoleRow({ label, icon, count, total, tone }) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0;
  return (
    <div className="min-w-0">
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <span className="inline-flex min-w-0 items-center gap-1.5 text-sm font-medium text-slate-700">
          <AppIcon name={icon} size="xs" className="shrink-0 text-slate-400" />
          <span className="truncate">{label}</span>
        </span>
        <span className="shrink-0 text-xs tabular-nums text-slate-500 sm:text-sm">
          {fmt(count)}
          <span className="ml-1 text-slate-400">· {pct}%</span>
        </span>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-[width] duration-700 ease-out ${tone}`}
          style={{ width: `${Math.max(pct, pct > 0 ? 4 : 0)}%` }}
        />
      </div>
    </div>
  );
}

const ROLE_ROWS = [
  {
    label: "Entrepreneurs",
    short: "Founders",
    key: "totalEntrepreneurs",
    icon: "rocket",
    tone: "bg-[#080c1b]",
    toneDark: "bg-sky-400",
    fill: "#080c1b",
    fillDark: "#7dd3fc",
  },
  {
    label: "Mentors",
    short: "Mentors",
    key: "totalMentors",
    icon: "graduation-cap",
    tone: "bg-slate-700",
    toneDark: "bg-slate-400",
    fill: "#334155",
    fillDark: "#94a3b8",
  },
  {
    label: "Vendors",
    short: "Vendors",
    key: "totalVendors",
    icon: "store",
    tone: "bg-blue-600",
    toneDark: "bg-blue-400",
    fill: "#2563eb",
    fillDark: "#60a5fa",
  },
  {
    label: "Marketing",
    short: "Marketing",
    key: "totalMarketing",
    icon: "megaphone",
    tone: "bg-slate-500",
    toneDark: "bg-violet-400",
    fill: "#64748b",
    fillDark: "#a78bfa",
  },
  {
    label: "Couriers",
    short: "Couriers",
    key: "totalCouriers",
    icon: "truck",
    tone: "bg-slate-300",
    toneDark: "bg-teal-400",
    fill: "#94a3b8",
    fillDark: "#2dd4bf",
  },
];

const CHART_TYPES = [
  { id: "bar", label: "Bars" },
  { id: "donut", label: "Donut" },
  { id: "horizontal", label: "Rows" },
  { id: "table", label: "Table" },
];

function roleValues(stats, isDark = false) {
  return ROLE_ROWS.map((row) => ({
    ...row,
    tone: isDark ? row.toneDark || row.tone : row.tone,
    fill: isDark ? row.fillDark || row.fill : row.fill,
    value: Number(stats?.[row.key] ?? 0) || 0,
  }));
}

function RoleEmptyNote({ total }) {
  if (total > 0) return null;
  return (
    <p className="mt-2 text-center text-xs text-slate-400">
      No role counts yet — chart will fill as users join.
    </p>
  );
}

function roleAnalytics(rows, total) {
  const ranked = [...rows].sort((a, b) => b.value - a.value);
  const activeRoles = rows.filter((r) => r.value > 0).length;
  const top = ranked[0] || null;
  const topShare = total > 0 && top ? Math.round((top.value / total) * 100) : 0;
  const avg = total > 0 ? total / Math.max(rows.length, 1) : 0;
  return { ranked, activeRoles, top, topShare, avg };
}

function RoleInsightsStrip({ rows, total }) {
  const { activeRoles, top, topShare, avg } = roleAnalytics(rows, total);
  const cards = [
    {
      label: "Largest role",
      value: top?.value ? top.short : "—",
      detail: top?.value ? `${fmt(top.value)} users · ${topShare}%` : "No data",
    },
    {
      label: "Concentration",
      value: `${topShare}%`,
      detail: "Share held by top role",
    },
    {
      label: "Active roles",
      value: `${activeRoles}/${rows.length}`,
      detail: "Roles with ≥1 account",
    },
    {
      label: "Avg / role",
      value: avg ? avg.toFixed(1) : "0",
      detail: `Across ${rows.length} role types`,
    },
  ];

  return (
    <div className="mb-4 grid grid-cols-2 gap-2 lg:grid-cols-4">
      {cards.map((card) => (
        <div
          key={card.label}
          className="rounded-xl border border-slate-200/80 bg-slate-50/60 px-3 py-2.5"
        >
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
            {card.label}
          </p>
          <p className="mt-1 text-sm font-semibold tabular-nums tracking-tight text-slate-900 sm:text-base">
            {card.value}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">{card.detail}</p>
        </div>
      ))}
    </div>
  );
}

function RoleBarChart({ stats, total, isDark = false }) {
  const rows = roleValues(stats, isDark);
  const values = rows.map((r) => r.value);
  const max = Math.max(...values, 1);
  const width = 560;
  const height = 236;
  const padL = 36;
  const padR = 16;
  const padT = 28;
  const padB = 48;
  const chartW = width - padL - padR;
  const chartH = height - padT - padB;
  const gap = 16;
  const barW = (chartW - gap * (ROLE_ROWS.length - 1)) / ROLE_ROWS.length;
  const grid = isDark ? "#334155" : "#e2e8f0";
  const valueFill = isDark ? "#f1f5f9" : "#0f172a";
  const labelFill = isDark ? "#94a3b8" : "#64748b";
  const mutedFill = isDark ? "#64748b" : "#94a3b8";
  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="w-full overflow-hidden">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-52 w-full sm:h-56"
        role="img"
        aria-label="Users by role bar chart with counts and share"
      >
        {ticks.map((t) => {
          const y = padT + chartH * (1 - t);
          const tick = Math.round(max * t);
          return (
            <g key={t}>
              <line
                x1={padL}
                x2={width - padR}
                y1={y}
                y2={y}
                stroke={grid}
                strokeWidth="1"
                strokeDasharray={t === 0 || t === 1 ? "0" : "4 4"}
              />
              <text
                x={padL - 8}
                y={y + 3}
                textAnchor="end"
                fill={labelFill}
                style={{ fontSize: 10, fontWeight: 600 }}
              >
                {tick}
              </text>
            </g>
          );
        })}

        {rows.map((row, i) => {
          const value = row.value;
          const share = total > 0 ? Math.round((value / total) * 100) : 0;
          const h = (value / max) * chartH;
          const x = padL + i * (barW + gap);
          const y = padT + chartH - h;
          return (
            <g key={row.key}>
              <rect
                x={x}
                y={y}
                width={barW}
                height={Math.max(h, value > 0 ? 4 : 0)}
                rx="7"
                fill={row.fill}
                opacity={value > 0 ? 1 : 0.22}
              >
                <title>
                  {row.label}: {fmt(value)} users ({share}% of directory)
                </title>
              </rect>
              <text
                x={x + barW / 2}
                y={value > 0 ? y - 14 : padT + chartH - 14}
                textAnchor="middle"
                fill={valueFill}
                style={{ fontSize: 12, fontWeight: 700 }}
              >
                {fmt(value)}
              </text>
              <text
                x={x + barW / 2}
                y={value > 0 ? y - 2 : padT + chartH - 2}
                textAnchor="middle"
                fill={mutedFill}
                style={{ fontSize: 9, fontWeight: 600 }}
              >
                {share}%
              </text>
              <text
                x={x + barW / 2}
                y={height - 22}
                textAnchor="middle"
                fill={labelFill}
                style={{ fontSize: 11, fontWeight: 600 }}
              >
                {row.short}
              </text>
              <text
                x={x + barW / 2}
                y={height - 8}
                textAnchor="middle"
                fill={mutedFill}
                style={{ fontSize: 9 }}
              >
                {row.label === row.short ? "role" : "segment"}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-5">
        {rows.map((row) => {
          const share = total > 0 ? Math.round((row.value / total) * 100) : 0;
          return (
            <div
              key={row.key}
              className="flex items-center gap-2 rounded-lg border border-slate-200/70 px-2.5 py-2"
            >
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: row.fill }}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] font-semibold text-slate-700">{row.label}</p>
                <p className="tabular-nums text-[10px] text-slate-500">
                  {fmt(row.value)} · {share}%
                </p>
              </div>
            </div>
          );
        })}
      </div>
      <RoleEmptyNote total={total} />
    </div>
  );
}

function RoleDonutChart({ stats, total, isDark = false }) {
  const rows = roleValues(stats, isDark);
  const { ranked } = roleAnalytics(rows, total);
  const safeTotal = Math.max(total, 1);
  const size = 220;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 72;
  const stroke = 28;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  const track = isDark ? "#334155" : "#e2e8f0";
  const centerFill = isDark ? "#f8fafc" : "#0f172a";
  const subFill = isDark ? "#94a3b8" : "#64748b";

  return (
    <div className="flex flex-col items-center gap-5 lg:flex-row lg:items-stretch lg:justify-between lg:gap-8">
      <div className="relative shrink-0 self-center">
        <svg
          viewBox={`0 0 ${size} ${size}`}
          className="h-52 w-52 sm:h-56 sm:w-56"
          role="img"
          aria-label="Users by role donut chart"
        >
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke={track}
            strokeWidth={stroke}
          />
          {rows.map((row) => {
            const value = row.value;
            const portion = value / safeTotal;
            const dash = portion * circumference;
            const gap = circumference - dash;
            const el = (
              <circle
                key={row.key}
                cx={cx}
                cy={cy}
                r={radius}
                fill="none"
                stroke={row.fill}
                strokeWidth={stroke}
                strokeDasharray={`${dash} ${gap}`}
                strokeDashoffset={-offset}
                strokeLinecap="butt"
                transform={`rotate(-90 ${cx} ${cy})`}
                opacity={value > 0 ? 1 : 0}
              >
                <title>
                  {row.label}: {fmt(value)} ({Math.round(portion * 100)}%)
                </title>
              </circle>
            );
            offset += dash;
            return el;
          })}
          <text
            x={cx}
            y={cy - 8}
            textAnchor="middle"
            fill={centerFill}
            style={{ fontSize: 28, fontWeight: 700 }}
          >
            {fmt(total)}
          </text>
          <text
            x={cx}
            y={cy + 12}
            textAnchor="middle"
            fill={subFill}
            style={{ fontSize: 11, fontWeight: 600 }}
          >
            total accounts
          </text>
          <text
            x={cx}
            y={cy + 28}
            textAnchor="middle"
            fill={subFill}
            style={{ fontSize: 9 }}
          >
            live directory
          </text>
        </svg>
      </div>

      <ul className="grid w-full min-w-0 flex-1 grid-cols-1 gap-2.5">
        {ranked.map((row, index) => {
          const pct = total > 0 ? (row.value / total) * 100 : 0;
          const pctRounded = Math.round(pct);
          return (
            <li
              key={row.key}
              className="rounded-xl border border-slate-200/80 bg-slate-50/40 px-3 py-2.5"
            >
              <div className="flex items-center gap-3">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[10px] font-bold tabular-nums text-slate-500">
                  {index + 1}
                </span>
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: row.fill }}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate text-sm font-semibold text-slate-800">{row.label}</p>
                    <p className="shrink-0 text-sm font-semibold tabular-nums text-slate-900">
                      {fmt(row.value)}
                    </p>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-200/80">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.max(pct, row.value > 0 ? 3 : 0)}%`,
                          backgroundColor: row.fill,
                        }}
                      />
                    </div>
                    <span className="shrink-0 text-[11px] font-semibold tabular-nums text-slate-500">
                      {pctRounded}%
                    </span>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function RoleHorizontalChart({ stats, total, isDark = false }) {
  const rows = roleValues(stats, isDark);
  const { ranked, avg } = roleAnalytics(rows, total);
  const max = Math.max(...rows.map((r) => r.value), 1);

  return (
    <div className="space-y-3.5">
      {ranked.map((row, index) => {
        const pctOfMax = Math.round((row.value / max) * 100);
        const share = total > 0 ? Math.round((row.value / total) * 100) : 0;
        const vsAvg = avg > 0 ? row.value - avg : 0;
        const vsAvgLabel =
          Math.abs(vsAvg) < 0.05
            ? "at average"
            : vsAvg > 0
              ? `+${vsAvg.toFixed(1)} vs avg`
              : `${vsAvg.toFixed(1)} vs avg`;
        return (
          <div
            key={row.key}
            className="rounded-xl border border-slate-200/80 bg-slate-50/40 px-3 py-3"
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex min-w-0 items-center gap-2 text-sm font-semibold text-slate-800">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[10px] font-bold tabular-nums text-slate-500">
                  {index + 1}
                </span>
                <AppIcon name={row.icon} size="xs" className="shrink-0 text-slate-400" />
                <span className="truncate">{row.label}</span>
              </span>
              <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
                <span className="font-semibold text-slate-900">{fmt(row.value)} users</span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">
                  {share}% share
                </span>
                <span className="text-slate-500">{vsAvgLabel}</span>
              </div>
            </div>
            <div className="relative h-3 overflow-hidden rounded-full bg-slate-200/70">
              <div
                className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-700 ease-out"
                style={{
                  width: `${Math.max(pctOfMax, row.value > 0 ? 6 : 0)}%`,
                  backgroundColor: row.fill,
                }}
              />
              {avg > 0 ? (
                <span
                  className="absolute inset-y-0 w-px bg-slate-500/70"
                  style={{ left: `${Math.min(100, (avg / max) * 100)}%` }}
                  title={`Directory average (${avg.toFixed(1)})`}
                />
              ) : null}
            </div>
          </div>
        );
      })}
      <p className="text-[11px] text-slate-400">
        Vertical marker = average users per role ({avg ? avg.toFixed(1) : "0"}).
      </p>
      <RoleEmptyNote total={total} />
    </div>
  );
}

function RoleTableChart({ stats, total, isDark = false }) {
  const rows = roleValues(stats, isDark);
  const { ranked, avg } = roleAnalytics(rows, total);
  const max = Math.max(...rows.map((r) => r.value), 1);

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead className="data-grid-head text-[11px] font-semibold uppercase tracking-wide">
            <tr>
              <th className="px-3 py-2.5">#</th>
              <th className="px-3 py-2.5">Role</th>
              <th className="px-3 py-2.5 text-right">Users</th>
              <th className="px-3 py-2.5 text-right">Share</th>
              <th className="px-3 py-2.5 text-right">vs Avg</th>
              <th className="min-w-[7rem] px-3 py-2.5">Distribution</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {ranked.map((row, index) => {
              const share = total > 0 ? (row.value / total) * 100 : 0;
              const vsAvg = avg > 0 ? row.value - avg : 0;
              const barPct = Math.round((row.value / max) * 100);
              return (
                <tr key={row.key} className="data-grid-row">
                  <td className="px-3 py-2.5 tabular-nums text-slate-400">{index + 1}</td>
                  <td className="px-3 py-2.5">
                    <span className="inline-flex items-center gap-2 font-medium text-slate-800">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: row.fill }}
                        aria-hidden="true"
                      />
                      <AppIcon name={row.icon} size="xs" className="text-slate-400" />
                      {row.label}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-slate-900">
                    {fmt(row.value)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-slate-600">
                    {share.toFixed(1)}%
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right tabular-nums ${
                      vsAvg > 0.05
                        ? "text-emerald-700"
                        : vsAvg < -0.05
                          ? "text-amber-700"
                          : "text-slate-500"
                    }`}
                  >
                    {vsAvg > 0.05 ? "+" : ""}
                    {vsAvg.toFixed(1)}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.max(barPct, row.value > 0 ? 4 : 0)}%`,
                          backgroundColor: row.fill,
                        }}
                      />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="border-t border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
            <tr>
              <td className="px-3 py-2.5" colSpan={2}>
                Directory total
              </td>
              <td className="px-3 py-2.5 text-right tabular-nums text-slate-900">
                {fmt(total)}
              </td>
              <td className="px-3 py-2.5 text-right tabular-nums">100%</td>
              <td className="px-3 py-2.5 text-right tabular-nums text-slate-500">
                avg {avg.toFixed(1)}
              </td>
              <td className="px-3 py-2.5" />
            </tr>
          </tfoot>
        </table>
      </div>
      <RoleEmptyNote total={total} />
    </div>
  );
}

function RoleDistributionChart({ stats, total, chartType, isDark = false }) {
  const rows = roleValues(stats, isDark);
  return (
    <div className="min-w-0">
      <RoleInsightsStrip rows={rows} total={total} />
      {chartType === "donut" ? (
        <RoleDonutChart stats={stats} total={total} isDark={isDark} />
      ) : chartType === "horizontal" ? (
        <RoleHorizontalChart stats={stats} total={total} isDark={isDark} />
      ) : chartType === "table" ? (
        <RoleTableChart stats={stats} total={total} isDark={isDark} />
      ) : (
        <RoleBarChart stats={stats} total={total} isDark={isDark} />
      )}
      {chartType === "donut" ? <RoleEmptyNote total={total} /> : null}
    </div>
  );
}

const EMPTY_OPS = {
  newUsers90d: null,
  pendingProducts: null,
  paymentReviews: null,
  lowStock: null,
  bestSellers: null,
  bookingBreakdown: [],
  topBestSellers: [],
};

function daysAgoIso(days) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

async function fetchPendingProductCount() {
  try {
    const response = await API.get("/admin/products/pending", {
      params: { page: 1, pageSize: 1 },
    });
    const total =
      response.data?.totalCount ??
      response.data?.TotalCount ??
      response.data?.count ??
      response.data?.Count;
    if (Number.isFinite(Number(total))) return Number(total);
    return normalizeList(response.data?.items ?? response.data).length;
  } catch {
    return 0;
  }
}

function Panel({ children, className = "" }) {
  return (
    <section className={`dash-panel p-5 sm:p-6 ${className}`}>{children}</section>
  );
}

export default function AdminDashboardHomeView({
  auth,
  stats,
  onNavigate,
  navigateToView,
}) {
  const { isDark } = usePlatformTheme();
  const s = stats ?? {};
  const activeUsers = s.activeUsers ?? s.totalUsers ?? 0;
  const pending = s.pendingVerifications ?? 0;
  const verifiedUsers = s.verifiedUsers ?? s.verifiedProviders ?? 0;
  const rejectedUsers = s.rejectedUsers ?? 0;
  const unverifiedUsers = s.unverifiedUsers ?? pending;
  const roleTotal = ROLE_ROWS.reduce((sum, row) => sum + (s[row.key] ?? 0), 0);
  const themedRoles = roleValues(s, isDark);
  const [ops, setOps] = useState(EMPTY_OPS);
  const [roleChartType, setRoleChartType] = useState("bar");

  useEffect(() => {
    let cancelled = false;
    const from = daysAgoIso(90);
    const to = daysAgoIso(0);

    (async () => {
      const settled = await Promise.allSettled([
        fetchUserReport(from, to),
        fetchBookingReport(from, to),
        fetchPendingProductCount(),
        fetchOrdersForPaymentReview(),
        fetchLowStockProducts(),
        fetchMarketplaceProducts({ sort: "bestsellers", pageSize: 50 }),
      ]);

      if (cancelled) return;

      const userReport = settled[0].status === "fulfilled" ? settled[0].value : null;
      const bookingReport = settled[1].status === "fulfilled" ? settled[1].value : null;
      const pendingProducts = settled[2].status === "fulfilled" ? settled[2].value : 0;
      const paymentReviews =
        settled[3].status === "fulfilled" ? normalizeList(settled[3].value).length : 0;
      const lowStockRaw = settled[4].status === "fulfilled" ? settled[4].value : [];
      const lowStock = Array.isArray(lowStockRaw)
        ? lowStockRaw.length
        : Number(lowStockRaw?.count ?? lowStockRaw?.Count ?? 0) || 0;
      const catalog = settled[5].status === "fulfilled" ? normalizeList(settled[5].value) : [];
      const flagged = catalog.filter((p) => p.isBestSeller);
      const bestSellers = flagged.length;
      const topBestSellers = [...(flagged.length ? flagged : catalog)]
        .sort(
          (a, b) =>
            Number(b.soldQuantity || 0) - Number(a.soldQuantity || 0) ||
            String(a.name || "").localeCompare(String(b.name || ""))
        )
        .slice(0, 4)
        .map((p) => ({
          id: p.id,
          name: p.name || "Product",
          vendorName: p.vendorName || "Vendor",
          soldQuantity: Number(p.soldQuantity || 0) || 0,
          isBestSeller: Boolean(p.isBestSeller),
        }));

      const bookingItems = normalizeList(
        bookingReport?.items ?? bookingReport?.Items ?? bookingReport
      );
      const bookingBreakdown = bookingItems
        .map((row) => ({
          status: String(row.status ?? row.Status ?? "—"),
          total: Number(row.totalBookings ?? row.TotalBookings ?? row.count ?? row.Count ?? 0) || 0,
        }))
        .filter((row) => row.total > 0)
        .sort((a, b) => b.total - a.total)
        .slice(0, 5);

      setOps({
        newUsers90d: Number(
          userReport?.newUsers ?? userReport?.NewUsers ?? userReport?.new_users ?? 0
        ) || 0,
        pendingProducts: Number(pendingProducts) || 0,
        paymentReviews,
        lowStock,
        bestSellers,
        bookingBreakdown,
        topBestSellers,
      });
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const openUsers = (status) => {
    if (navigateToView) {
      navigateToView(
        VIEW_KEYS.USERS,
        status ? { status } : {}
      );
      return;
    }
    onNavigate?.("/users");
  };

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  const opsQueueTotal = (ops.paymentReviews ?? 0) + (ops.lowStock ?? 0);
  const attentionLines = [];
  if ((ops.paymentReviews ?? 0) > 0) {
    attentionLines.push(`${fmt(ops.paymentReviews)} payment review${ops.paymentReviews === 1 ? "" : "s"}`);
  }
  if ((ops.lowStock ?? 0) > 0) {
    attentionLines.push(`${fmt(ops.lowStock)} low-stock item${ops.lowStock === 1 ? "" : "s"}`);
  }

  const launchTiles = getLaunchTiles(auth.role, auth.isSuperAdmin);
  const verifiedPct =
    Number(s.totalUsers) > 0
      ? Math.round((Number(verifiedUsers) / Number(s.totalUsers)) * 100)
      : 0;

  return (
    <div className="dash-home relative mx-auto w-full max-w-7xl space-y-5 pb-8 sm:space-y-6">
      <div className="dash-home-atmosphere pointer-events-none absolute inset-x-0 -top-6 h-72" aria-hidden="true" />

      <header className="relative flex flex-col gap-4 border-b border-slate-200/80 pb-5 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-700 sm:text-[11px]">
            Live platform pulse
          </p>
          <h2 className="mt-1.5 break-words text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
            {greeting}, {auth.username}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-500">
            People, verifications, marketplace ops, reports, and network tools — in one workspace view.
          </p>
          <button
            type="button"
            onClick={() => onNavigate?.("/inquiries/inbox")}
            className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-[#0a66c2] px-4 text-sm font-semibold text-white transition hover:bg-[#004182]"
          >
            <AppIcon name="mail" size="sm" className="!h-4 !w-4" />
            Inquiry
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-3">
          {[
            { label: "Active users", value: activeUsers, icon: "users", tone: "text-slate-900" },
            { label: "In queue", value: pending, icon: "shield-check", tone: "text-blue-700" },
            { label: "Ops open", value: opsQueueTotal, icon: "package", tone: "text-slate-900" },
          ].map((m) => (
            <div key={m.label} className="dash-stat-chip">
              <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                <AppIcon name={m.icon} size="xs" className="text-slate-400" />
                {m.label}
              </p>
              <p className={`mt-1 text-2xl font-semibold tabular-nums tracking-tight sm:text-3xl ${m.tone}`}>
                {fmt(m.value)}
              </p>
            </div>
          ))}
        </div>
      </header>

      <section className="dash-hero">
        <div
          className="dash-hero-glow pointer-events-none absolute inset-0 opacity-40"
          style={{
            background:
              "radial-gradient(600px 280px at 15% 20%, rgba(37,99,235,0.45), transparent 60%), radial-gradient(420px 220px at 88% 80%, rgba(14,165,233,0.22), transparent 55%)",
          }}
          aria-hidden="true"
        />
        <div className="relative flex flex-col gap-6 p-5 sm:p-6 lg:flex-row lg:items-end lg:justify-between lg:p-8">
          <div className="min-w-0 max-w-xl">
            <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-blue-300">
              <AppIcon name="shield-check" size="xs" className="text-blue-300" />
              Attention
            </p>
            <h3 className="mt-3 text-xl font-semibold tracking-tight sm:text-2xl lg:text-3xl">
              {pending > 0
                ? `${fmt(pending)} verification${pending === 1 ? "" : "s"} waiting on you`
                : opsQueueTotal > 0
                  ? "Verification queue is clear — marketplace work remains"
                  : "Verification queue is clear"}
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              {pending > 0
                ? "Providers stay blocked until an admin reviews their submission."
                : attentionLines.length
                  ? `Also open: ${attentionLines.join(" · ")}.`
                  : "No pending approvals. New requests will show here first."}
            </p>
            <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-semibold text-slate-300">
              <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1">
                {verifiedPct}% verified
              </span>
              <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1">
                {fmt(ops.newUsers90d)} new · 90d
              </span>
              <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1">
                {fmt(s.totalBookings)} bookings
              </span>
            </div>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-3">
            <button
              type="button"
              onClick={() => onNavigate?.("/verification/approvals")}
              className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500 sm:w-auto"
            >
              Open verification queue
            </button>
            <button
              type="button"
              onClick={() => onNavigate?.("/users")}
              className="w-full rounded-xl border border-white/20 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10 sm:w-auto"
            >
              Browse users
            </button>
            <button
              type="button"
              onClick={() => onNavigate?.("/inquiries/inbox")}
              className="w-full rounded-xl border border-white/20 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10 sm:w-auto"
            >
              Support inquiries
            </button>
          </div>
        </div>
      </section>

      <Panel className="relative overflow-hidden">
        <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h3 className="inline-flex items-center gap-2 text-base font-semibold tracking-tight text-slate-900 sm:text-lg">
              <AppIcon name="layout-dashboard" size="sm" className="text-slate-500" />
              Command center
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Jump into reports, inventory, network, and ops that sit outside the older home layout
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {launchTiles.map((tile) => (
            <button
              key={tile.path + tile.title}
              type="button"
              onClick={() => onNavigate?.(tile.path)}
              className={`dash-launch-tile ${LAUNCH_ACCENTS[tile.accent] || LAUNCH_ACCENTS.blue}`}
            >
              <span className="dash-launch-tile__icon">
                <AppIcon name={tile.icon} size="sm" />
              </span>
              <span className="mt-2 block text-sm font-semibold text-slate-900">{tile.title}</span>
              <span className="mt-0.5 block text-[11px] leading-snug text-slate-500">{tile.desc}</span>
            </button>
          ))}
        </div>
      </Panel>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start lg:gap-6">
        <div className="flex flex-col gap-5 lg:col-span-7">
          <Panel>
            <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
              <div>
                <h3 className="inline-flex items-center gap-2 text-base font-semibold tracking-tight text-slate-900 sm:text-lg">
                  <AppIcon name="users" size="sm" className="text-slate-500" />
                  Users by role
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Live directory split across platform roles
                </p>
              </div>
              <p className="text-sm tabular-nums text-slate-400">{fmt(roleTotal)} total</p>
            </div>
            <div className="grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2">
              {themedRoles.map((row) => (
                <RoleRow
                  key={row.key}
                  label={row.label}
                  icon={row.icon}
                  count={row.value}
                  total={roleTotal}
                  tone={row.tone}
                />
              ))}
            </div>
          </Panel>

          <Panel>
            <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <h3 className="inline-flex items-center gap-2 text-base font-semibold tracking-tight text-slate-900 sm:text-lg">
                  <AppIcon name="trending-up" size="sm" className="text-slate-500" />
                  Role distribution
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Admin analytics — counts, share %, concentration, and ranking by role
                </p>
              </div>
              <div className="flex flex-col items-stretch gap-2 sm:items-end">
                <p className="text-sm font-semibold tabular-nums text-slate-500">
                  {fmt(roleTotal)} accounts in directory
                </p>
                <div
                  className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5"
                  role="tablist"
                  aria-label="Role chart type"
                >
                  {CHART_TYPES.map((type) => {
                    const active = roleChartType === type.id;
                    return (
                      <button
                        key={type.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setRoleChartType(type.id)}
                        className={`rounded-[0.625rem] px-2.5 py-1.5 text-xs font-semibold transition ${
                          active
                            ? "bg-white text-slate-900 shadow-sm"
                            : "text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        {type.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
            <RoleDistributionChart
              stats={s}
              total={roleTotal}
              chartType={roleChartType}
              isDark={isDark}
            />
          </Panel>

          <Panel>
            <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="inline-flex items-center gap-2 text-base font-semibold tracking-tight text-slate-900 sm:text-lg">
                  <AppIcon name="store" size="sm" className="text-slate-500" />
                  Marketplace ops
                </h3>
                <p className="mt-0.5 text-sm text-slate-500">Queues that need admin action</p>
              </div>
              <div className="flex flex-wrap gap-2 text-[11px] font-semibold tabular-nums text-slate-500">
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1">
                  {fmt(ops.bestSellers)} best sellers
                </span>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1">
                  {fmt(s.totalBookings)} bookings
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {[
                {
                  label: "Payments",
                  value: ops.paymentReviews,
                  icon: "shopping-cart",
                  path: "/products/orders",
                  tone: "text-amber-700",
                },
                {
                  label: "Low stock",
                  value: ops.lowStock,
                  icon: "alert-triangle",
                  path: "/products/inventory",
                  tone: "text-slate-900",
                },
              ].map((card) => (
                <button
                  key={card.path}
                  type="button"
                  onClick={() => onNavigate?.(card.path)}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2.5 text-left transition hover:border-slate-300 hover:bg-white"
                >
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-slate-500 ring-1 ring-slate-200">
                    <AppIcon name={card.icon} size="sm" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      {card.label}
                    </span>
                    <span className={`block text-xl font-semibold tabular-nums ${card.tone}`}>
                      {fmt(card.value)}
                    </span>
                  </span>
                </button>
              ))}
            </div>

            <div className="mt-4 min-w-0 border-t border-slate-100 pt-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                Bookings by status
              </p>
              {ops.bookingBreakdown.length > 0 ? (
                <div className="mt-3 space-y-2">
                  {(() => {
                    const bookingTotal = ops.bookingBreakdown.reduce(
                      (sum, b) => sum + (Number(b.total) || 0),
                      0
                    );
                    const max = Math.max(...ops.bookingBreakdown.map((b) => b.total), 1);
                    return ops.bookingBreakdown.map((b) => {
                      const share =
                        bookingTotal > 0
                          ? Math.round((Number(b.total) / bookingTotal) * 100)
                          : 0;
                      return (
                        <div key={b.status} className="min-w-0">
                          <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                            <span className="truncate capitalize text-slate-700">{b.status}</span>
                            <span className="shrink-0 tabular-nums text-slate-500">
                              {fmt(b.total)}
                              <span className="ml-1.5 text-slate-400">{share}%</span>
                            </span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-[#0a66c2]"
                              style={{
                                width: `${Math.max(
                                  Math.round((b.total / max) * 100),
                                  b.total > 0 ? 6 : 0
                                )}%`,
                              }}
                            />
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              ) : (
                <p className="mt-2 text-sm text-slate-400">No booking activity in the last 90 days.</p>
              )}
            </div>
          </Panel>
        </div>

        <div className="flex flex-col gap-5 lg:col-span-5">
          <Panel>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h3 className="inline-flex items-center gap-2 text-base font-semibold tracking-tight text-slate-900 sm:text-lg">
                  <AppIcon name="package" size="sm" className="text-slate-500" />
                  Featured products
                </h3>
                <p className="mt-0.5 text-sm text-slate-500">Top catalog movers</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate?.("/marketplace")}
                className="shrink-0 text-xs font-semibold text-blue-700 hover:text-blue-800"
              >
                Marketplace
              </button>
            </div>
            {ops.topBestSellers?.length ? (
              <ul className="divide-y divide-slate-100">
                {ops.topBestSellers.map((item, index) => (
                  <li
                    key={item.id ?? `${item.name}-${index}`}
                    className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold tabular-nums text-slate-600">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-900">{item.name}</p>
                      <p className="truncate text-xs text-slate-500">
                        {item.vendorName}
                        {item.isBestSeller ? " · Best seller" : ""}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs tabular-nums text-slate-500">
                      {fmt(item.soldQuantity)} sold
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-400">No catalog products to rank yet.</p>
            )}
          </Panel>

          <Panel>
            <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-400">
              <AppIcon name="users" size="xs" className="text-slate-400" />
              Registry
            </p>
            <p className="mt-1 text-xs text-slate-400">Click a counter to open Manage Users</p>
            <div className="mt-3 space-y-3">
              <CounterButton
                label="Total users"
                value={s.totalUsers}
                icon="users"
                onClick={() => openUsers()}
              />
              <CounterButton
                label="Verified users"
                value={verifiedUsers}
                icon="badge-check"
                tone="text-emerald-700"
                onClick={() => openUsers("verified")}
              />
              <CounterButton
                label="Rejected users"
                value={rejectedUsers}
                icon="x"
                tone="text-red-700"
                onClick={() => openUsers("rejected")}
              />
              <CounterButton
                label="Unverified users"
                value={unverifiedUsers}
                icon="shield"
                tone="text-slate-700"
                onClick={() => openUsers("unverified")}
              />
              <CounterButton
                label="Pending verification"
                value={pending}
                icon="shield-check"
                tone="text-blue-700"
                onClick={() =>
                  navigateToView
                    ? navigateToView(VIEW_KEYS.VERIFICATION_APPROVALS)
                    : onNavigate?.("/verification/approvals")
                }
              />
              <CounterButton
                label="Inactive"
                value={s.inactiveUsers}
                icon="user"
                onClick={() => openUsers()}
              />
              <CounterButton
                label="New users (90d)"
                value={ops.newUsers90d}
                icon="trending-up"
                tone="text-slate-900"
                onClick={() => onNavigate?.("/reports")}
              />
            </div>
            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500">
              <span>
                <span className="font-semibold tabular-nums text-slate-800">
                  {fmt(s.totalNotifications)}
                </span>{" "}
                notices sent
              </span>
              <span>
                <span className="font-semibold tabular-nums text-slate-800">
                  {fmt(s.totalBookmarks)}
                </span>{" "}
                saves
              </span>
            </div>
          </Panel>

          <Panel>
            <h3 className="inline-flex items-center gap-2 text-base font-semibold tracking-tight text-slate-900 sm:text-lg">
              <AppIcon name="shield-check" size="sm" className="text-slate-500" />
              Needs attention
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Prioritized queues — open what still needs a decision
            </p>
            <ul className="mt-3 space-y-2">
              {[
                {
                  title: "Provider verifications",
                  desc: "Profiles waiting for approval",
                  path: "/verification/approvals",
                  icon: "shield-check",
                  count: pending,
                  tone: "bg-blue-50 text-blue-800",
                },
                {
                  title: "Payment reviews",
                  desc: "Bank proofs awaiting decision",
                  path: "/products/orders",
                  icon: "shopping-cart",
                  count: ops.paymentReviews,
                  tone: "bg-amber-50 text-amber-800",
                },
                {
                  title: "Low stock alerts",
                  desc: "Inventory below threshold",
                  path: "/products/inventory",
                  icon: "alert-triangle",
                  count: ops.lowStock,
                  tone: "bg-slate-100 text-slate-800",
                },
                {
                  title: "Unread alerts",
                  desc: "Admin inbox notifications",
                  path: "/notifications",
                  icon: "bell",
                  count: s.unreadNotifications ?? 0,
                  tone: "bg-indigo-50 text-indigo-800",
                },
              ]
                .sort((a, b) => Number(b.count || 0) - Number(a.count || 0))
                .map((item) => (
                  <li key={item.path}>
                    <button
                      type="button"
                      onClick={() => onNavigate?.(item.path)}
                      className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left transition hover:border-slate-300 hover:bg-slate-50"
                    >
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                        <AppIcon name={item.icon} size="sm" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-slate-900">{item.title}</span>
                        <span className="block truncate text-xs text-slate-500">{item.desc}</span>
                      </span>
                      <span
                        className={`inline-flex min-w-[2rem] items-center justify-center rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${item.tone}`}
                      >
                        {fmt(item.count)}
                      </span>
                    </button>
                  </li>
                ))}
            </ul>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onNavigate?.("/notifications/send")}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Broadcast
              </button>
              <button
                type="button"
                onClick={() => onNavigate?.("/reports")}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Reports
              </button>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
