import API from "./api";
import { buildScheduledAt, mapBooking, normalizeList } from "./apiUtils";
import { getApiErrorMessage } from "./authApi";
import { toApiPaymentMethod } from "./ordersApi";

export async function fetchMyBookings() {
  const response = await API.get("/bookings/me");
  return normalizeList(response.data).map(mapBooking);
}

/** Paid multi-session packages with remaining bookable slots. */
export async function fetchMyPackageCredits() {
  try {
    const response = await API.get("/bookings/package-credits");
    return normalizeList(response.data?.items ?? response.data).map((row) => ({
      packageOrderId: row.packageOrderId ?? row.orderId ?? row.OrderId,
      orderId: row.orderId ?? row.packageOrderId ?? row.OrderId,
      mentorUserId: row.mentorUserId ?? row.MentorUserId,
      mentorName: row.mentorName ?? row.MentorName ?? row.mentorUserName ?? "Mentor",
      mentorUserName: row.mentorUserName ?? row.MentorUserName,
      packageId: row.packageId ?? row.PackageId,
      packageTitle: row.packageTitle ?? row.PackageTitle ?? "Mentorship package",
      totalSessions: Number(row.totalSessions ?? 0) || 0,
      usedSessions: Number(row.usedSessions ?? 0) || 0,
      remainingSessions: Number(row.remainingSessions ?? 0) || 0,
      canBookNext: row.canBookNext !== false && Number(row.remainingSessions ?? 0) > 0,
      amount: row.amount ?? row.TotalAmount ?? null,
      paymentMethod: row.paymentMethod ?? null,
      paymentStatus: row.paymentStatus ?? null,
    }));
  } catch (err) {
    if (err?.response?.status === 404 || err?.response?.status === 405) return [];
    throw Object.assign(
      new Error(getApiErrorMessage(err, "Unable to load package credits.")),
      { status: err?.response?.status, response: err?.response }
    );
  }
}

/**
 * Bookable slots for a mentor.
 * Backend stores UTC; labels are Pakistan wall time (PKT).
 * Prefer startUtc as scheduledAt when booking.
 */
export async function fetchMyWeeklyAvailability() {
  const response = await API.get("/bookings/mentor/availability");
  return response.data;
}

export async function saveMyWeeklyAvailability(days) {
  const response = await API.put("/bookings/mentor/availability", { days });
  return response.data?.item ?? response.data;
}

export async function fetchMentorAvailability(mentorUserId, date) {
  const response = await API.get(`/bookings/mentors/${mentorUserId}/availability`, {
    params: date ? { date } : {},
  });
  const data = response.data;
  const raw = data?.slots ?? data?.availableSlots ?? data;
  return normalizeList(raw).map((slot) => {
    if (typeof slot === "string") {
      return { time: slot, label: slot, available: true, date: null, startUtc: null };
    }

    const startRaw = slot.startUtc ?? slot.StartUtc ?? slot.startTime ?? null;
    const endRaw = slot.endUtc ?? slot.EndUtc ?? null;
    const label = String(slot.label ?? slot.Label ?? "");

    const labelMatch = label.match(/^(\d{4}-\d{2}-\d{2})\s+(\d{1,2}:\d{2})/);
    const dayKey = labelMatch?.[1] ?? (date || null);
    const time =
      labelMatch?.[2] ?? slot.time ?? slot.startTime ?? slot.slot ?? null;

    return {
      time,
      label: label || time,
      date: dayKey,
      available: slot.available ?? slot.isAvailable ?? slot.IsAvailable ?? true,
      startUtc: startRaw,
      endUtc: endRaw,
    };
  });
}

export async function createMentorBooking({
  mentorUserId,
  scheduledAt,
  notes = "",
  packageId,
  packageOrderId,
  paymentMethod = "ibft",
}) {
  const body = {
    mentorUserId,
    scheduledAt,
    notes: notes || undefined,
  };
  if (packageOrderId != null && Number(packageOrderId) > 0) {
    body.packageOrderId = Number(packageOrderId);
  } else {
    body.packageId = packageId != null ? String(packageId) : undefined;
    body.paymentMethod = toApiPaymentMethod(paymentMethod);
  }
  const response = await API.post("/bookings/mentor", body);
  const data = response.data ?? {};
  const bookingRaw = data.booking?.booking ?? data.booking ?? data;
  const orderRaw = data.booking?.order ?? data.order ?? null;
  return {
    booking: mapBooking(bookingRaw),
    order: orderRaw,
    raw: data,
  };
}

/** Build booking from date/time or prefer startUtc when available. */
export async function createBooking(payload) {
  const mentorUserId = payload.mentorUserId ?? payload.mentorId;
  const scheduledAt =
    payload.scheduledAt ??
    payload.startUtc ??
    buildScheduledAt(payload.date, payload.time);
  return createMentorBooking({
    mentorUserId,
    scheduledAt,
    notes: payload.notes,
    packageId: payload.packageId,
    packageOrderId: payload.packageOrderId,
    paymentMethod: payload.paymentMethod,
  });
}

export async function cancelBooking(bookingId, { reason } = {}) {
  try {
    const response = await API.post(`/bookings/${encodeURIComponent(bookingId)}/cancel`, {
      reason: reason || undefined,
    });
    return response.data?.booking ?? response.data ?? { cancelled: true };
  } catch (err) {
    throw Object.assign(
      new Error(getApiErrorMessage(err, "Unable to cancel booking.")),
      { status: err?.response?.status, response: err?.response }
    );
  }
}

/** Mentor shares or clears the video meeting link on an upcoming session. */
export async function setBookingMeetingLink(bookingId, meetingUrl) {
  try {
    const response = await API.put(
      `/bookings/${encodeURIComponent(bookingId)}/meeting-link`,
      { meetingUrl: meetingUrl || "" }
    );
    return mapBooking(response.data?.booking ?? response.data ?? {});
  } catch (err) {
    throw Object.assign(
      new Error(getApiErrorMessage(err, "Unable to save meeting link.")),
      { status: err?.response?.status, response: err?.response }
    );
  }
}

/** Mentor/entrepreneur moves an upcoming session; both parties are emailed. */
export async function rescheduleBooking(bookingId, { scheduledAt, notes, reason } = {}) {
  try {
    const response = await API.post(
      `/bookings/${encodeURIComponent(bookingId)}/reschedule`,
      {
        scheduledAt,
        notes: notes || undefined,
        reason: reason || notes || undefined,
      }
    );
    return mapBooking(response.data?.booking ?? response.data ?? {});
  } catch (err) {
    throw Object.assign(
      new Error(getApiErrorMessage(err, "Unable to reschedule session.")),
      {
        status: err?.response?.status,
        response: err?.response,
        code: err?.response?.data?.code,
      }
    );
  }
}
