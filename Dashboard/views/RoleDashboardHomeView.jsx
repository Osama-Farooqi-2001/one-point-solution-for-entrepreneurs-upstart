import React from "react";
import AppIcon from "../../src/components/ui/AppIcon";
import {
  getDashboardHero,
  getStatCards,
  getActionCards,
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

/**
 * Role home — same visual language as AdminDashboardHomeView,
 * with role-specific stats and shortcuts only.
 */
export default function RoleDashboardHomeView({ auth, stats, onNavigate }) {
  const role = normalizeRole(auth.role);
  const hero = getDashboardHero(auth.role, auth.isSuperAdmin);
  const statCards = getStatCards(auth.role, auth.isSuperAdmin, stats);
  const actionCards = getActionCards(auth.role);
  const unread = stats?.unreadNotifications ?? 0;
  const primaryAction = actionCards[0];
  const secondaryAction = actionCards[1];

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 pb-8 sm:space-y-6">
      <header className="flex flex-col gap-4 border-b border-slate-200 pb-5 md:flex-row md:items-end md:justify-between">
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
        </div>

        <div className="grid grid-cols-2 gap-6 sm:flex sm:items-center sm:gap-8 sm:text-right">
          {statCards.slice(0, 2).map((card, index) => (
            <React.Fragment key={card.title}>
              {index > 0 && (
                <div className="hidden h-12 w-px bg-slate-200 sm:block" aria-hidden="true" />
              )}
              <div>
                <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400 sm:text-[11px]">
                  <AppIcon name={card.icon} size="xs" className="text-slate-400" />
                  {card.title}
                </p>
                <p
                  className={`mt-0.5 text-2xl font-semibold tabular-nums tracking-tight sm:text-3xl ${
                    index === 1 ? "text-blue-700" : "text-slate-900"
                  }`}
                >
                  {card.value}
                </p>
              </div>
            </React.Fragment>
          ))}
        </div>
      </header>

      <section className="dash-hero">
        <div
          className="dash-hero-glow pointer-events-none absolute inset-0 opacity-40"
          style={{
            background:
              "radial-gradient(600px 280px at 15% 20%, rgba(37,99,235,0.45), transparent 60%)",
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
          </div>
        </div>
      </section>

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
              <div
                key={card.title}
                className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-3 sm:px-4 sm:py-4"
              >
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
              <AppIcon name="rocket" size="sm" className="text-slate-500" />
              Jump in
            </h3>
            <p className="mt-1 text-sm text-slate-500">Shortcuts for your role</p>
            <ul className="mt-4 divide-y divide-slate-100">
              {actionCards.map((item) => (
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
