import React, { useEffect, useMemo, useState } from "react";
import PageHeader from "../../components/common/PageHeader";
import AppIcon from "../../../src/components/ui/AppIcon";
import {
  fetchMyWeeklyAvailability,
  saveMyWeeklyAvailability,
} from "../../../src/api/bookingsApi";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatPreviewDate(value) {
  if (!value) return "Upcoming";
  try {
    return new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  } catch {
    return value;
  }
}

export default function MentorAvailabilityView() {
  const [days, setDays] = useState(
    WEEKDAYS.map((name, weekday) => ({
      weekday,
      weekdayName: name,
      enabled: false,
      times: [],
    }))
  );
  const [defaultTimes, setDefaultTimes] = useState([
    "10:00",
    "10:45",
    "11:30",
    "12:15",
    "13:00",
    "13:45",
  ]);
  const [upcoming, setUpcoming] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    setLoading(true);
    fetchMyWeeklyAvailability()
      .then((data) => {
        if (Array.isArray(data?.defaultSlotTimes) && data.defaultSlotTimes.length) {
          setDefaultTimes(data.defaultSlotTimes);
        }
        if (Array.isArray(data?.days) && data.days.length) {
          setDays(
            WEEKDAYS.map((name, weekday) => {
              const match = data.days.find((d) => Number(d.weekday) === weekday) || {};
              return {
                weekday,
                weekdayName: name,
                enabled: Boolean(match.enabled),
                times: Array.isArray(match.times) ? match.times : [],
              };
            })
          );
        }
        setUpcoming(Array.isArray(data?.upcomingOpenSlots) ? data.upcomingOpenSlots : []);
      })
      .catch((err) => setError(err?.response?.data?.message || err?.message || "Load failed."))
      .finally(() => setLoading(false));
  }, []);

  function toggleDay(weekday) {
    setDays((prev) =>
      prev.map((d) =>
        d.weekday === weekday
          ? {
              ...d,
              enabled: !d.enabled,
              times: !d.enabled && d.times.length === 0 ? [...defaultTimes] : d.times,
            }
          : d
      )
    );
  }

  function toggleTime(weekday, time) {
    setDays((prev) =>
      prev.map((d) => {
        if (d.weekday !== weekday) return d;
        const has = d.times.includes(time);
        return {
          ...d,
          times: has ? d.times.filter((t) => t !== time) : [...d.times, time].sort(),
          enabled: true,
        };
      })
    );
  }

  async function handleSave() {
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const saved = await saveMyWeeklyAvailability(days);
      setUpcoming(Array.isArray(saved?.upcomingOpenSlots) ? saved.upcomingOpenSlots : []);
      setSuccess("Availability saved. Upcoming open slots refreshed.");
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Save failed.");
    } finally {
      setSaving(false);
    }
  }

  const enabledDays = days.filter((day) => day.enabled).length;
  const enabledSlots = days.reduce(
    (sum, day) => sum + (day.enabled ? day.times.length : 0),
    0
  );

  const groupedPreview = useMemo(() => {
    const groups = [];
    upcoming.forEach((slot) => {
      const key = slot.pktDate || slot.label || "Upcoming";
      const last = groups[groups.length - 1];
      if (!last || last.key !== key) {
        groups.push({ key, date: slot.pktDate, slots: [slot] });
      } else {
        last.slots.push(slot);
      }
    });
    return groups.slice(0, 7);
  }, [upcoming]);

  return (
    <div className="mx-auto w-full max-w-7xl">
      <PageHeader
        title="Session availability"
        icon="calendar"
        subtitle="Choose weekdays and 45-minute PKT slots entrepreneurs can book."
      />

      {error ? (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}
      {success ? (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {success}
        </div>
      ) : null}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-5 py-10 text-center text-sm text-slate-500 shadow-sm">
          Loading your weekly schedule…
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm sm:px-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e8f1fb] px-3 py-1 text-xs font-semibold text-[#0a66c2]">
                <AppIcon name="calendar" size="xs" />
                {enabledDays} day{enabledDays === 1 ? "" : "s"} open
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                <AppIcon name="clock" size="xs" />
                {enabledSlots} weekly slot{enabledSlots === 1 ? "" : "s"}
              </span>
            </div>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex h-10 items-center rounded-xl bg-[#0a66c2] px-4 text-sm font-semibold text-white hover:bg-[#004182] disabled:opacity-60"
            >
              {saving ? "Saving…" : "Save availability"}
            </button>
          </div>

          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {days.map((day) => (
              <section
                key={day.weekday}
                className={`rounded-2xl border p-4 shadow-sm transition ${
                  day.enabled
                    ? "border-[#0a66c2]/30 bg-white"
                    : "border-slate-200 bg-slate-50/80"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span
                      className={`inline-flex h-10 w-10 items-center justify-center rounded-xl text-xs font-bold ${
                        day.enabled
                          ? "bg-[#0a66c2] text-white"
                          : "bg-white text-slate-500 ring-1 ring-slate-200"
                      }`}
                    >
                      {DAY_SHORT[day.weekday]}
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">{day.weekdayName}</h3>
                      <p className="text-xs text-slate-500">
                        {day.enabled
                          ? `${day.times.length} slot${day.times.length === 1 ? "" : "s"} selected`
                          : "Closed"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={day.enabled}
                    onClick={() => toggleDay(day.weekday)}
                    className={`relative h-6 w-11 rounded-full transition ${
                      day.enabled ? "bg-[#0a66c2]" : "bg-slate-300"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition ${
                        day.enabled ? "left-5" : "left-0.5"
                      }`}
                    />
                  </button>
                </div>

                {day.enabled ? (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {defaultTimes.map((time) => {
                      const active = day.times.includes(time);
                      return (
                        <button
                          key={time}
                          type="button"
                          onClick={() => toggleTime(day.weekday, time)}
                          className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                            active
                              ? "border-[#0a66c2] bg-[#0a66c2] text-white"
                              : "border-slate-200 bg-white text-slate-600 hover:border-[#0a66c2]/40"
                          }`}
                        >
                          {time}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="mt-4 text-xs text-slate-400">
                    Turn this day on to offer booking times.
                  </p>
                )}
              </section>
            ))}
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center gap-2">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#e8f1fb] text-[#0a66c2]">
                <AppIcon name="clock" size="sm" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Next open slots</h3>
                <p className="text-xs text-slate-500">Preview of what entrepreneurs can book next</p>
              </div>
            </div>

            {upcoming.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center">
                <p className="text-sm font-medium text-slate-700">No custom slots saved yet</p>
                <p className="mt-1 text-xs text-slate-500">
                  Default weekday times (10:00–13:45 PKT) apply until you save a schedule.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {groupedPreview.map((group) => (
                  <div key={group.key}>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                      {formatPreviewDate(group.date)}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {group.slots.map((slot) => (
                        <span
                          key={`${slot.pktDate}-${slot.pktStart}`}
                          className="rounded-full border border-[#d6e6f7] bg-[#e8f1fb] px-3 py-1 text-xs font-semibold text-[#0a66c2]"
                        >
                          {slot.pktStart || slot.label}
                          {slot.pktEnd ? `–${slot.pktEnd}` : ""}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
