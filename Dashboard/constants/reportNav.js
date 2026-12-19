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

const ALL_REPORTS = Object.values(REPORTS);

const REPORTS_BY_ROLE = {
  [ROLES.ENTREPRENEUR]: [REPORTS.orderStatus, REPORTS.connectionRequests],
  [ROLES.VENDOR]: [
    REPORTS.vendorSales,
    REPORTS.sales,
    REPORTS.monthlyOrders,
    REPORTS.stockBalance,
    REPORTS.orderStatus,
    REPORTS.connectionRequests,
  ],
  [ROLES.MENTOR]: [REPORTS.sales, REPORTS.orderStatus, REPORTS.connectionRequests],
  [ROLES.MARKETING]: [
    REPORTS.sales,
    REPORTS.connectionRequests,
    REPORTS.serviceListings,
    REPORTS.inquiries,
    REPORTS.favorites,
    REPORTS.ratings,
    REPORTS.marketingPackageInterest,
  ],
  [ROLES.COURIER]: [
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
};

export function reportPath(key) {
  return `/reports/${key}`;
}

export function reportKeyFromPath(path) {
  const value = String(path || "");
  if (!value.startsWith("/reports/")) return "";
  return decodeURIComponent(value.slice("/reports/".length));
}

export function reportsForRole(role, isSuperAdmin) {
  if (isAdminRole(role, isSuperAdmin)) return ALL_REPORTS;
  return REPORTS_BY_ROLE[normalizeRole(role)] || REPORTS_BY_ROLE[ROLES.ENTREPRENEUR];
}
