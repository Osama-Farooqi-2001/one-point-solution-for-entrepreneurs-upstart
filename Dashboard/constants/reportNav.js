import { ROLES, isAdminRole, normalizeRole } from "./roles";

const REPORTS = {
  vendorSales: { key: "vendor-sales", title: "Vendor sales" },
  sales: { key: "sales", title: "Sales ledger" },
  monthlyOrders: { key: "monthly-orders", title: "Monthly orders" },
  stockBalance: { key: "stock-balance", title: "Stock balance" },
  orderStatus: { key: "order-status", title: "Order status" },
  connectionRequests: { key: "connection-requests", title: "Connection requests" },
  pendingVerification: { key: "pending-verification", title: "Pending verification" },
  serviceListings: { key: "service-listings", title: "Service listings" },
  inquiries: { key: "inquiries", title: "Inquiries" },
  favorites: { key: "favorites", title: "Favorites" },
  ratings: { key: "ratings", title: "Ratings" },
  courierAssignments: { key: "courier-assignments", title: "Delivery assignments" },
  courierOutForDelivery: { key: "courier-out-for-delivery", title: "Out for delivery" },
  courierDelivered: { key: "courier-delivered", title: "Delivered orders" },
  marketingPackageInterest: { key: "marketing-package-interest", title: "Package interest" },
};

const REPORT_GROUPS = [
  {
    key: "user",
    label: "User Report",
    roles: [ROLES.ENTREPRENEUR, ROLES.ADMIN],
    reports: [
      REPORTS.orderStatus,
      REPORTS.connectionRequests,
      REPORTS.pendingVerification,
    ],
  },
  {
    key: "vendor",
    label: "Vendor Report",
    roles: [ROLES.VENDOR, ROLES.ADMIN],
    reports: [
      REPORTS.vendorSales,
      REPORTS.sales,
      REPORTS.monthlyOrders,
      REPORTS.stockBalance,
      REPORTS.orderStatus,
      REPORTS.connectionRequests,
    ],
  },
  {
    key: "mentor",
    label: "Mentor Report",
    roles: [ROLES.MENTOR, ROLES.ADMIN],
    reports: [REPORTS.sales, REPORTS.orderStatus, REPORTS.connectionRequests],
  },
  {
    key: "marketing",
    label: "Marketing Report",
    roles: [ROLES.MARKETING, ROLES.ADMIN],
    reports: [
      REPORTS.sales,
      REPORTS.connectionRequests,
      REPORTS.serviceListings,
      REPORTS.inquiries,
      REPORTS.favorites,
      REPORTS.ratings,
      REPORTS.marketingPackageInterest,
    ],
  },
  {
    key: "courier",
    label: "Courier Report",
    roles: [ROLES.COURIER, ROLES.ADMIN],
    reports: [
      REPORTS.sales,
      REPORTS.orderStatus,
      REPORTS.connectionRequests,
      REPORTS.serviceListings,
      REPORTS.inquiries,
      REPORTS.favorites,
      REPORTS.ratings,
      REPORTS.courierAssignments,
      REPORTS.courierOutForDelivery,
      REPORTS.courierDelivered,
    ],
  },
];

const ROLE_REPORT_KEYS = {
  [ROLES.ENTREPRENEUR]: ["order-status", "connection-requests"],
  [ROLES.VENDOR]: [
    "vendor-sales",
    "sales",
    "monthly-orders",
    "stock-balance",
    "order-status",
    "connection-requests",
  ],
  [ROLES.MENTOR]: ["sales", "order-status", "connection-requests"],
  [ROLES.MARKETING]: [
    "sales",
    "connection-requests",
    "service-listings",
    "inquiries",
    "favorites",
    "ratings",
    "marketing-package-interest",
  ],
  [ROLES.COURIER]: [
    "sales",
    "order-status",
    "connection-requests",
    "service-listings",
    "inquiries",
    "favorites",
    "ratings",
    "courier-assignments",
    "courier-out-for-delivery",
    "courier-delivered",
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
