import React from "react";
import AppIcon from "../../src/components/ui/AppIcon";
import {
  getDashboardHero,
  getStatCards,
  getActionCards,
  getLaunchTiles,
  getInquiryDashboardPath,
} from "../constants/dashboardContent";
import { normalizeRole } from "../constants/roles";

function fmt(value, fallback = "0") {
  if (value === null || value === undefined) return fallback;
  if (typeof value === "number") return value.toLocaleString();
  return String(value);
}

function Panel({ children, className = "" }) {
  return (
    <section className={`dash-panel p-5 sm:p-6 ${className}`}>{children}</section>
  );
}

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

/**
 * Role home — same visual language as AdminDashboardHomeView,
 * with role-specific stats and shortcuts only.
 */
export default function RoleDashboardHomeView({ auth, stats, onNavigate }) {
  const role = normalizeRole(auth.role);
  const hero = getDashboardHero(auth.role, auth.isSuperAdmin);
  const statCards = getStatCards(auth.role, auth.isSuperAdmin, stats);
  const actionCards = getActionCards(auth.role);
  const launchTiles = getLaunchTiles(auth.role, auth.isSuperAdmin);
  const unread = stats?.unreadNotifications ?? 0;
  const inquiryPath = getInquiryDashboardPath(auth.role, auth.isSuperAdmin);
  const primaryAction = actionCards[0];
  const secondaryAction = actionCards[1];
  const tertiaryAction = actionCards[2];

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <div className="dash-home relative mx-auto w-full max-w-7xl space-y-5 pb-8 sm:space-y-6">
      <header className="relative flex flex-col gap-4 border-b border-slate-200/80 pb-5 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-700 sm:text-[11px]">
            {hero.title || "Your workspace"}
          </p>
          <h2 className="mt-1.5 break-words text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">
            {greeting}, {auth.username}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-500">
            {hero.intro}
          </p>
          <button
            type="button"
            onClick={() => onNavigate?.(inquiryPath)}
            className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-[#0a66c2] px-4 text-sm font-semibold text-white transition hover:bg-[#004182]"
          >
            <AppIcon name="message-square" size="sm" className="!h-4 !w-4" />
            Open inbox
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-3">
          {statCards.slice(0, 2).map((card, index) => (
            <div key={card.title} className="dash-stat-chip">
              <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                <AppIcon name={card.icon} size="xs" className="text-slate-400" />
                {card.title}
              </p>
              <p
                className={`mt-1 text-2xl font-semibold tabular-nums tracking-tight sm:text-3xl ${
                  index === 1 ? "text-blue-700" : "text-slate-900"
                }`}
              >
                {card.value}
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
              <AppIcon name="layout-dashboard" size="xs" className="text-blue-300" />
              Continue
            </p>
            <h3 className="mt-3 text-xl font-semibold tracking-tight sm:text-2xl lg:text-3xl">
              {primaryAction?.title || "Continue where you left off"}
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              {primaryAction?.desc ||
                "Use the shortcuts below to manage your profile, connections, and activity."}
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-3">
            {primaryAction && (
              <button
                type="button"
                onClick={() => onNavigate?.(primaryAction.path)}
                className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500 sm:w-auto"
              >
                {primaryAction.action || "Open"}
              </button>
            )}
            {secondaryAction && (
              <button
                type="button"
                onClick={() => onNavigate?.(secondaryAction.path)}
                className="w-full rounded-xl border border-white/20 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10 sm:w-auto"
              >
                {secondaryAction.action || secondaryAction.title}
              </button>
            )}
            {tertiaryAction && (
              <button
                type="button"
                onClick={() => onNavigate?.(tertiaryAction.path)}
                className="w-full rounded-xl border border-white/20 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10 sm:w-auto"
              >
                {tertiaryAction.action || tertiaryAction.title}
              </button>
            )}
          </div>
        </div>
      </section>

      <Panel className="relative overflow-hidden">
        <div className="mb-4">
          <h3 className="inline-flex items-center gap-2 text-base font-semibold tracking-tight text-slate-900 sm:text-lg">
            <AppIcon name="rocket" size="sm" className="text-slate-500" />
            Workspace launchpad
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Extra tools beyond the basics — open what you need in one tap
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-3">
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
        <Panel className="lg:col-span-7">
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <div>
              <h3 className="inline-flex items-center gap-2 text-base font-semibold tracking-tight text-slate-900 sm:text-lg">
                <AppIcon name="trending-up" size="sm" className="text-slate-500" />
                Your numbers
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Live counts for your {role} workspace
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            {statCards.map((card) => (
              <div key={card.title} className="dash-stat-chip !p-3 sm:!p-4">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  <AppIcon name={card.icon} size="xs" className="text-slate-400" />
                  {card.title}
                </p>
                <p className="mt-1.5 text-2xl font-semibold tabular-nums tracking-tight text-slate-900">
                  {card.value}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">{card.subtitle}</p>
              </div>
            ))}
          </div>
        </Panel>

        <div className="flex flex-col gap-5 lg:col-span-5">
          <Panel>
            <h3 className="inline-flex items-center gap-2 text-base font-semibold tracking-tight text-slate-900 sm:text-lg">
              <AppIcon name="list" size="sm" className="text-slate-500" />
              Suggested next steps
            </h3>
            <p className="mt-1 text-sm text-slate-500">Prioritized for your role</p>
            <ul className="mt-4 divide-y divide-slate-100">
              {actionCards.slice(0, 6).map((item) => (
                <li key={item.path + item.title}>
                  <button
                    type="button"
                    onClick={() => onNavigate?.(item.path)}
                    className="flex w-full items-center gap-3 py-3 text-left transition hover:opacity-80"
                  >
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-slate-500">
                      <AppIcon name={item.icon} size="sm" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-slate-900">
                        {item.title}
                      </span>
                      <span className="block truncate text-xs text-slate-500">{item.desc}</span>
                    </span>
                    <AppIcon name="chevron-right" size="xs" className="shrink-0 text-slate-400" />
                  </button>
                </li>
              ))}
            </ul>

            {unread > 0 && (
              <button
                type="button"
                onClick={() => onNavigate?.("/notifications")}
                className="mt-4 inline-flex w-full items-center gap-2 rounded-xl border border-blue-100 bg-blue-50/70 px-3 py-2.5 text-left text-sm font-semibold text-blue-800 transition hover:bg-blue-50"
              >
                <AppIcon name="bell" size="xs" className="text-blue-700" />
                {fmt(unread)} unread alert{unread === 1 ? "" : "s"} in your inbox
              </button>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
