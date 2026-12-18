import { PERMISSIONS } from "./permissions";
import { ROLES, isAdminRole, normalizeRole, isServiceProvider } from "./roles";

const notificationsSection = {
  label: "Notifications",
  icon: "bell",
  permission: PERMISSIONS.NOTIFICATIONS_VIEW,
  children: [
    { label: "All Notifications", path: "/notifications", permission: PERMISSIONS.NOTIFICATIONS_VIEW },
    { label: "Send Notification", path: "/notifications/send", permission: PERMISSIONS.NOTIFICATIONS_SEND },
  ],
};

const messagesSection = {
  label: "Messages",
  icon: "message-square",
  permission: PERMISSIONS.MESSAGES_VIEW,
  children: [
    { label: "Inbox", path: "/messages", permission: PERMISSIONS.MESSAGES_VIEW },
  ],
};

const marketingReportsSection = {
  label: "Reports",
  icon: "trending-up",
  permission: PERMISSIONS.REPORTS_VIEW,
  children: [
    { label: "User Reports", path: "/reports/users", permission: PERMISSIONS.REPORTS_VIEW },
    { label: "Vendor Reports", path: "/reports/vendors", permission: PERMISSIONS.REPORTS_VIEW },
    { label: "Mentor Reports", path: "/reports/mentors", permission: PERMISSIONS.REPORTS_VIEW },
  ],
};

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

const myProfileOnlySection = {
  label: "My Profile",
  icon: "user",
  permission: PERMISSIONS.PROFILE_VIEW,
  children: [
    { label: "My Profile", path: "/profile", permission: PERMISSIONS.PROFILE_VIEW },
  ],
};

/** Mentors / marketing / courier — services, not physical products. */
const serviceProviderProfileSection = {
  label: "My Profile",
  icon: "user",
  permission: PERMISSIONS.PROFILE_VIEW,
  children: [
    { label: "My Profile", path: "/profile", permission: PERMISSIONS.PROFILE_VIEW },
    { label: "Package Plans", path: "/profile/pricing", permission: PERMISSIONS.PRICING_MANAGE },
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
  ],
};

const adminReportsSection = {
  label: "Reports",
  icon: "trending-up",
  permission: PERMISSIONS.REPORTS_VIEW,
  children: [
    { label: "User Reports", path: "/reports/users", permission: PERMISSIONS.REPORTS_VIEW },
    { label: "Vendor Reports", path: "/reports/vendors", permission: PERMISSIONS.REPORTS_VIEW },
    { label: "Mentor Reports", path: "/reports/mentors", permission: PERMISSIONS.REPORTS_VIEW },
  ],
};

const adminNetworkSection = {
  label: "Network",
  icon: "search",
  permission: PERMISSIONS.SEARCH_VIEW,
  children: [
    { label: "Browse People", path: "/discover", permission: PERMISSIONS.SEARCH_VIEW },
    { label: "Messages", path: "/messages", permission: PERMISSIONS.MESSAGES_VIEW },
  ],
};

const ADMIN_NAV = [
  dashboardLink,
  {
    label: "My Profile",
    icon: "user",
    permission: PERMISSIONS.PROFILE_VIEW,
    children: [
      { label: "My Profile", path: "/profile", permission: PERMISSIONS.PROFILE_VIEW },
    ],
  },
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
  notificationsSection,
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
  adminReportsSection,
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
  ],
};

const ENTREPRENEUR_NAV = [
  dashboardLink,
  {
    label: "My Profile",
    icon: "user",
    permission: PERMISSIONS.PROFILE_VIEW,
    children: [
      { label: "My Profile", path: "/profile", permission: PERMISSIONS.PROFILE_VIEW },
    ],
  },
  discoverSection,
  myMentorSection,
  marketplaceSection,
  connectionsSection,
  messagesSection,
  notificationsSection,
];

const VENDOR_NAV = [
  dashboardLink,
  myProfileOnlySection,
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
  notificationsSection,
];

const MENTOR_NAV = [
  dashboardLink,
  serviceProviderProfileSection,
  {
    label: "Mentor Center",
    icon: "graduation-cap",
    permission: PERMISSIONS.CONNECTIONS_SESSIONS,
    children: [
      { label: "My Sessions", path: "/mentor/book", permission: PERMISSIONS.CONNECTIONS_SESSIONS },
      { label: "Find Vendors", path: "/find/vendors", permission: PERMISSIONS.CONNECTIONS_VENDORS },
      { label: "Browse Users", path: "/find/users", permission: PERMISSIONS.CONNECTIONS_USERS },
      { label: "Browse People", path: "/discover", permission: PERMISSIONS.SEARCH_VIEW },
    ],
  },
  marketplaceSection,
  connectionsSection,
  messagesSection,
  notificationsSection,
];

const MARKETING_NAV = [
  dashboardLink,
  serviceProviderProfileSection,
  discoverSection,
  marketplaceSection,
  connectionsSection,
  messagesSection,
  marketingReportsSection,
  notificationsSection,
];

const COURIER_NAV = [
  dashboardLink,
  serviceProviderProfileSection,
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
  notificationsSection,
];

const DEFAULT_NAV = [
  dashboardLink,
  {
    label: "My Profile",
    icon: "user",
    permission: PERMISSIONS.PROFILE_VIEW,
    children: [
      { label: "My Profile", path: "/profile", permission: PERMISSIONS.PROFILE_VIEW },
    ],
  },
  discoverSection,
  myMentorSection,
  marketplaceSection,
  connectionsSection,
  messagesSection,
  notificationsSection,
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
        const children = section.children.filter(
          (child) => !child.permission || hasPermission(child.permission)
        );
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

  const favoritesSection = buildFavoritesSection(favoritesCount);
  if (favoritesSection && hasPermission(PERMISSIONS.FAVORITES_VIEW)) {
    const dashboardIdx = nav.findIndex((s) => s.path === "/dashboard");
    nav.splice(dashboardIdx + 1, 0, favoritesSection);
  }

  return nav;
}

export { isServiceProvider };
