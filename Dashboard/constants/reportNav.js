import { ROLES, isAdminRole, normalizeRole } from "./roles";

const REPORTS = {
  // FYP-visible reports
  pendingVerification: { key: "pending-verification", title: "Pending verification" },
  connectionRequests: { key: "connection-requests", title: "Connection requests" },
  incompleteProfiles: { key: "incomplete-profiles", title: "Incomplete profiles" },
  productSales: { key: "vendor-sales", title: "Product sales" },
  monthlyOrders: { key: "monthly-orders", title: "Monthly orders" },
  stockBalance: { key: "stock-balance", title: "Stock balance" },
  orderStatus: { key: "order-status", title: "Order status" },
  paymentStatus: { key: "payment-status", title: "Payment status" },
  mentorSessions: { key: "mentor-sessions", title: "Mentor sessions" },
  mentorUpcomingSessions: { key: "mentor-upcoming-sessions", title: "Upcoming sessions" },

  // Kept in code for later; not shown in FYP accordions
  providerPricing: { key: "provider-pricing", title: "Provider pricing" },

  // Kept in code for later
  sales: { key: "sales", title: "Sales ledger" },
  serviceListings: { key: "service-listings", title: "Service listings" },
  inquiries: { key: "inquiries", title: "Inquiries" },
  favorites: { key: "favorites", title: "Favorites" },
  ratings: { key: "ratings", title: "Ratings" },
  courierAssignments: { key: "courier-assignments", title: "Delivery assignments" },
  courierOutForDelivery: { key: "courier-out-for-delivery", title: "Out for delivery" },
  courierDelivered: { key: "courier-delivered", title: "Delivered orders" },
  marketingPackageInterest: { key: "marketing-package-interest", title: "Package interest" },
};

const ALL_ROLE_VIEWERS = [
  ROLES.ENTREPRENEUR,
  ROLES.VENDOR,
  ROLES.MENTOR,
  ROLES.MARKETING,
  ROLES.COURIER,
  ROLES.ADMIN,
];

const REPORT_GROUPS = [
  {
    key: "user-account",
    label: "User & Account Reports",
    roles: ALL_ROLE_VIEWERS,
    reports: [
      REPORTS.pendingVerification,
      REPORTS.connectionRequests,
      REPORTS.incompleteProfiles,
    ],
  },
  {
    key: "marketplace",
    label: "Marketplace Reports",
    roles: [ROLES.VENDOR, ROLES.ADMIN],
    reports: [
      REPORTS.productSales,
      REPORTS.monthlyOrders,
      REPORTS.stockBalance,
    ],
  },
  {
    key: "order-payment",
    label: "Order & Payment Reports",
    roles: ALL_ROLE_VIEWERS,
    reports: [
      REPORTS.orderStatus,
      REPORTS.paymentStatus,
    ],
  },
  {
    key: "mentorship",
    label: "Mentorship Reports",
    roles: [ROLES.MENTOR, ROLES.ADMIN],
    reports: [
      REPORTS.mentorSessions,
      REPORTS.mentorUpcomingSessions,
    ],
  },
  {
    key: "pricing",
    label: "Pricing Reports",
    roles: [ROLES.MENTOR, ROLES.MARKETING, ROLES.COURIER, ROLES.ADMIN],
    reports: [REPORTS.providerPricing],
  },
];

const ROLE_REPORT_KEYS = {
  [ROLES.ENTREPRENEUR]: [
    "connection-requests",
    "order-status",
    "payment-status",
  ],
  [ROLES.VENDOR]: [
    "vendor-sales",
    "monthly-orders",
    "stock-balance",
    "order-status",
    "payment-status",
    "connection-requests",
  ],
  [ROLES.MENTOR]: [
    "mentor-sessions",
    "mentor-upcoming-sessions",
    "provider-pricing",
    "order-status",
    "payment-status",
    "connection-requests",
  ],
  [ROLES.MARKETING]: [
    "provider-pricing",
    "order-status",
    "payment-status",
    "connection-requests",
  ],
  [ROLES.COURIER]: [
    "provider-pricing",
    "order-status",
    "payment-status",
    "connection-requests",
  ],
};

export function reportPath(groupKey, reportKey) {
  return `/reports/${groupKey}/${reportKey}`;
}

export function reportRouteFromPath(path) {
  const value = String(path || "");
  if (!value.startsWith("/reports/")) return null;
  const parts = value
    .slice("/reports/".length)
    .split("/")
    .filter(Boolean)
    .map((part) => decodeURIComponent(part));
  if (parts.length >= 2) return { group: parts[0], key: parts[1] };
  if (parts.length === 1) return { group: "", key: parts[0] };
  return null;
}

export function reportKeyFromPath(path) {
  return reportRouteFromPath(path)?.key || "";
}

function reportsAllowedForRole(role, isSuperAdmin) {
  if (isAdminRole(role, isSuperAdmin)) return null;
  return new Set(ROLE_REPORT_KEYS[normalizeRole(role)] || ROLE_REPORT_KEYS[ROLES.ENTREPRENEUR]);
}

export function reportGroupsForRole(role, isSuperAdmin) {
  const normalized = isAdminRole(role, isSuperAdmin) ? ROLES.ADMIN : normalizeRole(role);
  const allowed = reportsAllowedForRole(role, isSuperAdmin);

  return REPORT_GROUPS.filter((group) => group.roles.includes(normalized)).map((group) => ({
    ...group,
    reports: group.reports.filter((report) => !allowed || allowed.has(report.key)),
  })).filter((group) => group.reports.length > 0);
}

export function defaultReportRoute(role, isSuperAdmin, reportKey = "") {
  const groups = reportGroupsForRole(role, isSuperAdmin);
  for (const group of groups) {
    const match = reportKey
      ? group.reports.find((report) => report.key === reportKey)
      : group.reports[0];
    if (match) return { group: group.key, key: match.key };
  }
  return null;
}
