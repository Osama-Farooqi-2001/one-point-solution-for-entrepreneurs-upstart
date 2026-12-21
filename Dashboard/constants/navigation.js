import { PERMISSIONS } from "./permissions";
import { ROLES, isAdminRole, normalizeRole, isServiceProvider } from "./roles";
import { reportGroupsForRole, reportPath } from "./reportNav";

const packagePlansLink = {
  label: "Package Plans",
  icon: "circle-dollar-sign",
  path: "/profile/pricing",
  permission: PERMISSIONS.PRICING_MANAGE,
  children: null,
};

const sendNotificationLink = {
  label: "Send Notification",
  icon: "send",
  path: "/notifications/send",
  permission: PERMISSIONS.NOTIFICATIONS_SEND,
  children: null,
};

const messagesSection = {
  label: "Messages",
  icon: "message-square",
  permission: PERMISSIONS.MESSAGES_VIEW,
  children: [
    { label: "Inbox", path: "/messages", permission: PERMISSIONS.MESSAGES_VIEW },
  ],
};

function reportsSection(role, isSuperAdmin) {
  return {
    label: "Reports",
    icon: "trending-up",
    permission: PERMISSIONS.REPORTS_VIEW,
    compact: true,
    children: reportGroupsForRole(role, isSuperAdmin).map((group) => ({
      label: group.label,
      permission: PERMISSIONS.REPORTS_VIEW,
      children: group.reports.map((report) => ({
        label: report.title,
        path: reportPath(group.key, report.key),
        permission: PERMISSIONS.REPORTS_VIEW,
      })),
    })),
  };
}

const dashboardLink = {
  label: "Dashboard",
  icon: "layout-dashboard",
  path: "/dashboard",
  permission: PERMISSIONS.DASHBOARD_VIEW,
  children: null,
};

/** Discover + package/rate price comparison (Marketing & Courier). */
const discoverSection = {
  label: "Discover",
  icon: "search",
  permission: PERMISSIONS.SEARCH_VIEW,
  children: [
    { label: "Browse People", path: "/discover", permission: PERMISSIONS.SEARCH_VIEW },
    { label: "Find Marketing", path: "/find/marketing", permission: PERMISSIONS.SEARCH_VIEW },
    { label: "Find Couriers", path: "/find/courier", permission: PERMISSIONS.SEARCH_VIEW },
    {
      label: "Marketing packages",
      path: "/marketing/packages",
      permission: PERMISSIONS.SEARCH_VIEW,
    },
    {
      label: "Compare Prices",
      path: "/compare-prices",
      permission: PERMISSIONS.SEARCH_VIEW,
    },
  ],
};

/** Booking lives under My Mentor, not Discover. */
const myMentorSection = {
  label: "My Mentor",
  icon: "graduation-cap",
  permission: PERMISSIONS.CONNECTIONS_SESSIONS,
  children: [
    {
      label: "Mentor Hub",
      path: "/mentor/hub",
      permission: PERMISSIONS.CONNECTIONS_SESSIONS,
    },
    {
      label: "Sessions Bookings",
      path: "/mentor/sessions",
      permission: PERMISSIONS.CONNECTIONS_SESSIONS,
    },
  ],
};

const marketplaceSection = {
  label: "Marketplace",
  icon: "shopping-cart",
  permission: PERMISSIONS.MARKETPLACE_VIEW,
  children: [
    { label: "Browse Products", path: "/marketplace", permission: PERMISSIONS.MARKETPLACE_VIEW },
    { label: "Cart", path: "/cart", permission: PERMISSIONS.CART_VIEW },
    { label: "My Orders", path: "/orders", permission: PERMISSIONS.ORDERS_VIEW },
  ],
};

/** Vendor Marketplace: Home = store browse; inventory = own catalog tools. */
const vendorMarketplaceSection = {
  label: "Marketplace",
  icon: "shopping-cart",
  permission: PERMISSIONS.PRODUCTS_MANAGE,
  children: [
    { label: "Home", path: "/marketplace", permission: PERMISSIONS.MARKETPLACE_VIEW },
    { label: "My Inventory", path: "/products/inventory", permission: PERMISSIONS.PRODUCTS_MANAGE },
    { label: "Orders", path: "/products/orders", permission: PERMISSIONS.PRODUCTS_MANAGE },
  ],
};

/** Admin marketplace ops — catalog + inventory + orders. */
const adminMarketplaceSection = {
  label: "Marketplace",
  icon: "package",
  permission: PERMISSIONS.PRODUCTS_MANAGE,
  children: [
    { label: "All Products", path: "/products/manage", permission: PERMISSIONS.PRODUCTS_MANAGE },
    { label: "Inventory", path: "/products/inventory", permission: PERMISSIONS.PRODUCTS_MANAGE },
    { label: "Orders", path: "/products/orders", permission: PERMISSIONS.PRODUCTS_MANAGE },
    { label: "Service offerings", path: "/services/admin", permission: PERMISSIONS.SERVICES_ADMIN },
  ],
};


const adminNetworkSection = {
  label: "Network",
  icon: "search",
  permission: PERMISSIONS.SEARCH_VIEW,
  children: [
    { label: "Browse People", path: "/discover", permission: PERMISSIONS.SEARCH_VIEW },
    { label: "My Inquiries", path: "/inquiries/mine", permission: PERMISSIONS.INQUIRIES_MINE },
    { label: "Inquiry Inbox", path: "/inquiries/inbox", permission: PERMISSIONS.INQUIRIES_INBOX },
    { label: "Messages", path: "/messages", permission: PERMISSIONS.MESSAGES_VIEW },
  ],
};

const ADMIN_NAV = [
  dashboardLink,
  {
    label: "Manage Users",
    icon: "users",
    permission: PERMISSIONS.USERS_VIEW,
    children: [
      { label: "Manage Users", path: "/users", permission: PERMISSIONS.USERS_VIEW },
      { label: "Add User", path: "/users/add", permission: PERMISSIONS.USERS_CREATE },
    ],
  },
  adminMarketplaceSection,
  adminNetworkSection,
  sendNotificationLink,
  {
    label: "Verification",
    icon: "shield-check",
    permission: PERMISSIONS.VERIFICATION_VIEW,
    children: [
      { label: "Unverified Users", path: "/verification/non-verified", permission: PERMISSIONS.VERIFICATION_VIEW },
      { label: "All Verifications", path: "/verification/all", permission: PERMISSIONS.VERIFICATION_VIEW },
      { label: "Verification Approvals", path: "/verification/approvals", permission: PERMISSIONS.VERIFICATION_APPROVE },
    ],
  },
];

const connectionsSection = {
  label: "Connections",
  icon: "handshake",
  permission: PERMISSIONS.CONNECTIONS_MANAGE,
  children: [
    { label: "My Connections", path: "/connections", permission: PERMISSIONS.CONNECTIONS_MANAGE },
    {
      label: "Sent Requests",
      path: "/connections/requests",
      permission: PERMISSIONS.CONNECTIONS_MANAGE,
    },
    { label: "My Inquiries", path: "/inquiries/mine", permission: PERMISSIONS.INQUIRIES_MINE },
    { label: "Inquiry Inbox", path: "/inquiries/inbox", permission: PERMISSIONS.INQUIRIES_INBOX },
  ],
};

const ENTREPRENEUR_NAV = [
  dashboardLink,
  discoverSection,
  myMentorSection,
  marketplaceSection,
  connectionsSection,
  messagesSection,
];

const VENDOR_NAV = [
  dashboardLink,
  vendorMarketplaceSection,
  {
    label: "Network",
    icon: "handshake",
    permission: PERMISSIONS.CONNECTIONS_MENTORS,
    children: [
      { label: "Find Mentors", path: "/find/mentors", permission: PERMISSIONS.CONNECTIONS_MENTORS },
      { label: "Browse Users", path: "/find/users", permission: PERMISSIONS.CONNECTIONS_USERS },
      { label: "Browse People", path: "/discover", permission: PERMISSIONS.SEARCH_VIEW },
    ],
  },
  connectionsSection,
  messagesSection,
];

const MENTOR_NAV = [
  dashboardLink,
  packagePlansLink,
  {
    label: "Mentor Center",
    icon: "graduation-cap",
    permission: PERMISSIONS.CONNECTIONS_SESSIONS,
    children: [
      { label: "My Sessions", path: "/mentor/book", permission: PERMISSIONS.CONNECTIONS_SESSIONS },
      { label: "My Availability", path: "/mentor/availability", permission: PERMISSIONS.CONNECTIONS_SESSIONS },
      { label: "Find Vendors", path: "/find/vendors", permission: PERMISSIONS.CONNECTIONS_VENDORS },
      { label: "Browse Users", path: "/find/users", permission: PERMISSIONS.CONNECTIONS_USERS },
      { label: "Browse People", path: "/discover", permission: PERMISSIONS.SEARCH_VIEW },
    ],
  },
  marketplaceSection,
  connectionsSection,
  messagesSection,
];

const MARKETING_NAV = [
  dashboardLink,
  packagePlansLink,
  discoverSection,
  marketplaceSection,
  connectionsSection,
  messagesSection,
];

const COURIER_NAV = [
  dashboardLink,
  packagePlansLink,
  {
    label: "Network",
    icon: "truck",
    permission: PERMISSIONS.CONNECTIONS_USERS,
    children: [
      { label: "Browse Users", path: "/find/users", permission: PERMISSIONS.CONNECTIONS_USERS },
      { label: "Browse People", path: "/discover", permission: PERMISSIONS.SEARCH_VIEW },
    ],
  },
  marketplaceSection,
  connectionsSection,
  messagesSection,
];

const DEFAULT_NAV = [
  dashboardLink,
  discoverSection,
  myMentorSection,
  marketplaceSection,
  connectionsSection,
  messagesSection,
];

const NAV_BY_ROLE = {
  [ROLES.ADMIN]: ADMIN_NAV,
  [ROLES.ENTREPRENEUR]: ENTREPRENEUR_NAV,
  [ROLES.VENDOR]: VENDOR_NAV,
  [ROLES.MENTOR]: MENTOR_NAV,
  [ROLES.MARKETING]: MARKETING_NAV,
  [ROLES.COURIER]: COURIER_NAV,
};

function filterNavByPermission(sections, hasPermission) {
  return sections
    .map((section) => {
      if (section.children) {
        const children = section.children
          .map((child) => {
            if (child.permission && !hasPermission(child.permission)) return null;
            if (!child.children) return child;
            const nested = child.children.filter(
              (item) => !item.permission || hasPermission(item.permission)
            );
            if (nested.length === 0) return null;
            return { ...child, children: nested };
          })
          .filter(Boolean);
        if (children.length === 0) return null;
        return { ...section, children };
      }
      if (section.permission && !hasPermission(section.permission)) return null;
      return section;
    })
    .filter(Boolean);
}

function buildFavoritesSection(count) {
  if (!count || count <= 0) return null;
  return {
    label: "Favorites",
    icon: "bookmark",
    permission: PERMISSIONS.FAVORITES_VIEW,
    children: [
      { label: "Saved Providers", path: "/favorites", permission: PERMISSIONS.FAVORITES_VIEW },
    ],
  };
}

export function getNavSectionsForRole(role, isSuperAdmin, hasPermission, favoritesCount = 0) {
  const normalized = normalizeRole(role);

  let nav;
  if (isAdminRole(role, isSuperAdmin)) {
    nav = filterNavByPermission(ADMIN_NAV, hasPermission);
  } else {
    nav = filterNavByPermission(NAV_BY_ROLE[normalized] ?? DEFAULT_NAV, hasPermission);
  }

  if (hasPermission(PERMISSIONS.REPORTS_VIEW)) {
    nav = [...nav, reportsSection(role, isSuperAdmin)];
  }

  const favoritesSection = buildFavoritesSection(favoritesCount);
  if (favoritesSection && hasPermission(PERMISSIONS.FAVORITES_VIEW)) {
    const dashboardIdx = nav.findIndex((s) => s.path === "/dashboard");
    nav.splice(dashboardIdx + 1, 0, favoritesSection);
  }

  return nav;
}

export { isServiceProvider };
