import { ROLES, isAdminRole, normalizeRole } from "./roles";

export function getDashboardHero(role, isSuperAdmin) {
  const normalized = normalizeRole(role);

  if (isAdminRole(role, isSuperAdmin)) {
    return {
      title: "Admin Dashboard",
      intro: "Manage your full system operations from one place.",
    };
  }

  const heroes = {
    [ROLES.ENTREPRENEUR]: {
      title: "Entrepreneur workspace",
      intro:
        "Mentors, vendors, marketplace, sessions, and connections — launch everything from one home.",
    },
    [ROLES.VENDOR]: {
      title: "Vendor workspace",
      intro:
        "Inventory, orders, storefront, and network tools to keep your catalog moving.",
    },
    [ROLES.MENTOR]: {
      title: "Mentor workspace",
      intro:
        "Sessions, packages, mentee network, and marketplace shortcuts in one place.",
    },
    [ROLES.MARKETING]: {
      title: "Marketing workspace",
      intro:
        "Packages, discovery, price compare, reports, and client connections — ready to launch.",
    },
    [ROLES.COURIER]: {
      title: "Courier workspace",
      intro:
        "Coverage, rates, network discovery, and marketplace demand at a glance.",
    },
  };

  return heroes[normalized] ?? {
    title: "Your workspace",
    intro: "Profile, discover, marketplace, and connections — continue from here.",
  };
}

function fmt(value, fallback = "0") {
  if (value === null || value === undefined) return fallback;
  if (typeof value === "number") return value.toLocaleString();
  return String(value);
}

export function getStatCards(role, isSuperAdmin, stats) {
  const normalized = normalizeRole(role);
  const s = stats ?? {};

  if (isAdminRole(role, isSuperAdmin)) {
    return [
      { icon: "users", title: "Active Users", value: fmt(s.activeUsers ?? s.totalUsers), subtitle: "Active accounts in database" },
      { icon: "shield-check", title: "Pending Verifications", value: fmt(s.pendingVerifications), subtitle: "Awaiting admin review" },
      { icon: "circle-check", title: "Verified Providers", value: fmt(s.verifiedProviders), subtitle: "Live marketplace profiles" },
      { icon: "calendar", title: "Mentor Bookings", value: fmt(s.totalBookings), subtitle: "Total platform bookings" },
    ];
  }

  const cardsByRole = {
    [ROLES.ENTREPRENEUR]: [
      { icon: "calendar", title: "My Bookings", value: fmt(s.myBookings), subtitle: "Mentor sessions booked" },
      { icon: "graduation-cap", title: "Available Mentors", value: fmt(s.availableMentors), subtitle: "Verified mentors" },
      { icon: "store", title: "Available Vendors", value: fmt(s.availableVendors), subtitle: "Verified vendors" },
      { icon: "bookmark", title: "Saved Favorites", value: fmt(s.favoritesCount), subtitle: "Bookmarked providers" },
    ],
    [ROLES.VENDOR]: [
      { icon: "star", title: "Shop Rating", value: fmt(s.averageRating, "—"), subtitle: "Customer feedback" },
      { icon: "circle-dollar-sign", title: "Published Plans", value: fmt(s.serviceListings ?? s.myServices), subtitle: "Active package plans" },
      { icon: "bookmark", title: "Bookmarks", value: fmt(s.bookmarksReceived ?? s.favoritesCount), subtitle: "Saved by users" },
      { icon: "mail", title: "Notifications", value: fmt(s.unreadNotifications), subtitle: "Unread updates" },
    ],
    [ROLES.MENTOR]: [
      { icon: "clock", title: "Pending Bookings", value: fmt(s.pendingBookings), subtitle: "Awaiting confirmation" },
      { icon: "circle-check", title: "Completed Sessions", value: fmt(s.completedSessions), subtitle: "Finished sessions" },
      { icon: "briefcase", title: "My Services", value: fmt(s.myServices), subtitle: "Active offerings" },
      { icon: "star", title: "Mentor Rating", value: fmt(s.averageRating, "—"), subtitle: "Average feedback" },
    ],
    [ROLES.MARKETING]: [
      { icon: "megaphone", title: "Campaigns", value: fmt(s.serviceListings ?? s.myServices), subtitle: "Listed services" },
      { icon: "star", title: "Rating", value: fmt(s.averageRating, "—"), subtitle: "Client feedback" },
      { icon: "bookmark", title: "Favorites", value: fmt(s.favoritesReceived ?? s.favoritesCount), subtitle: "Saved by users" },
      { icon: "mail", title: "Notifications", value: fmt(s.unreadNotifications), subtitle: "Unread updates" },
    ],
    [ROLES.COURIER]: [
      { icon: "star", title: "Rating", value: fmt(s.averageRating, "—"), subtitle: "Customer feedback" },
      { icon: "circle-dollar-sign", title: "Pricing Plans", value: fmt(s.serviceListings ?? s.myServices), subtitle: "Active rates" },
      { icon: "bookmark", title: "Bookmarks", value: fmt(s.bookmarksReceived ?? s.favoritesCount), subtitle: "Saved by users" },
      { icon: "mail", title: "Notifications", value: fmt(s.unreadNotifications), subtitle: "Unread updates" },
    ],
  };

  return cardsByRole[normalized] ?? [
    { icon: "user", title: "Profile Completeness", value: `${fmt(s.profileCompleteness, 0)}%`, subtitle: "Update your details" },
    { icon: "search", title: "Connections", value: fmt(s.connections), subtitle: "Find mentors/vendors" },
    { icon: "mail", title: "Notifications", value: fmt(s.unreadNotifications), subtitle: "Unread updates" },
    { icon: "settings", title: "Actions", value: fmt(s.pendingTasks), subtitle: "Pending tasks" },
  ];
}

export function getActionCards(role) {
  const normalized = normalizeRole(role);

  const cardsByRole = {
    [ROLES.ENTREPRENEUR]: [
      { icon: "mail", title: "Inquiry", desc: "Negotiate bulk stock and pricing with a vendor.", action: "Inquiry", path: "/inquiries/mine" },
      { icon: "store", title: "Find Vendors", desc: "Open a vendor profile and send a direct inquiry.", action: "Browse Vendors", path: "/find/vendors" },
      { icon: "graduation-cap", title: "Find a Mentor", desc: "Connect with mentors for guidance.", action: "Browse Mentors", path: "/find/mentors" },
      { icon: "briefcase", title: "Edit Profile", desc: "Update your details and get verified.", action: "Edit", path: "/profile" },
      { icon: "shopping-cart", title: "Marketplace", desc: "Browse products and place orders.", action: "Shop", path: "/marketplace" },
      { icon: "handshake", title: "My Connections", desc: "Manage requests and peers.", action: "Open", path: "/connections" },
      { icon: "calendar", title: "Mentor Sessions", desc: "Review upcoming bookings.", action: "Sessions", path: "/mentor/sessions" },
      { icon: "message-square", title: "Messages", desc: "Chat with your network.", action: "Inbox", path: "/messages" },
      { icon: "search", title: "Discover", desc: "Browse people across Upstart.", action: "Browse", path: "/discover" },
    ],
    [ROLES.VENDOR]: [
      { icon: "mail", title: "Inquiry", desc: "Reply to entrepreneur bulk and pricing inquiries.", action: "Inquiry", path: "/inquiries/inbox" },
      { icon: "package", title: "My Inventory", desc: "Add and stock products for the marketplace.", action: "Inventory", path: "/products/inventory" },
      { icon: "briefcase", title: "Edit Profile", desc: "Build your vendor storefront profile.", action: "Edit", path: "/profile" },
      { icon: "shopping-cart", title: "Sales Orders", desc: "Fulfill and track customer orders.", action: "Orders", path: "/products/orders" },
      { icon: "store", title: "Storefront", desc: "Preview how buyers see your catalog.", action: "Browse", path: "/marketplace" },
      { icon: "graduation-cap", title: "Find Mentors", desc: "Get guidance for growing your shop.", action: "Mentors", path: "/find/mentors" },
      { icon: "message-square", title: "Messages", desc: "Reply to buyers and peers.", action: "Inbox", path: "/messages" },
      { icon: "handshake", title: "Connections", desc: "Manage your business network.", action: "Open", path: "/connections" },
      { icon: "shield-check", title: "Get Verified", desc: "Upload CNIC and NTN for admin approval.", action: "Verify", path: "/profile" },
    ],
    [ROLES.MENTOR]: [
      { icon: "mail", title: "Inquiry", desc: "Reply to entrepreneur questions and pricing talks.", action: "Inquiry", path: "/inquiries/inbox" },
      { icon: "calendar", title: "Upcoming Sessions", desc: "Prepare for your next mentee calls.", action: "View Sessions", path: "/mentor/book" },
      { icon: "briefcase", title: "Edit Profile", desc: "Update your public mentor profile.", action: "Edit", path: "/profile" },
      { icon: "circle-dollar-sign", title: "Package Plans", desc: "List your mentorship packages.", action: "Plans", path: "/profile/pricing" },
      { icon: "store", title: "Find Vendors", desc: "Recommend suppliers to mentees.", action: "Vendors", path: "/find/vendors" },
      { icon: "handshake", title: "Connections", desc: "Stay close to your mentee network.", action: "Open", path: "/connections" },
      { icon: "message-square", title: "Messages", desc: "Message mentees and peers.", action: "Inbox", path: "/messages" },
      { icon: "shopping-cart", title: "Marketplace", desc: "Browse products for session prep.", action: "Shop", path: "/marketplace" },
      { icon: "search", title: "Discover", desc: "Find founders who need coaching.", action: "Browse", path: "/discover" },
    ],
    [ROLES.MARKETING]: [
      { icon: "mail", title: "Inquiry", desc: "Reply to entrepreneur pricing quote requests.", action: "Inquiry", path: "/inquiries/inbox" },
      { icon: "circle-dollar-sign", title: "Package Plans", desc: "Publish campaign and engagement packages.", action: "Plans", path: "/profile/pricing" },
      { icon: "megaphone", title: "Edit Profile", desc: "Showcase your marketing services.", action: "Edit", path: "/profile" },
      { icon: "search", title: "Get Discovered", desc: "Appear in entrepreneur searches.", action: "Discover", path: "/discover" },
      { icon: "trending-up", title: "Compare Prices", desc: "Benchmark packages across providers.", action: "Compare", path: "/compare-prices" },
      { icon: "file-text", title: "Reports", desc: "Generate and export your reports.", action: "Reports", path: "/reports" },
      { icon: "handshake", title: "Connections", desc: "Grow your client network.", action: "Open", path: "/connections" },
      { icon: "message-square", title: "Messages", desc: "Talk with leads and clients.", action: "Inbox", path: "/messages" },
      { icon: "shopping-cart", title: "Marketplace", desc: "Browse products and tools.", action: "Shop", path: "/marketplace" },
    ],
    [ROLES.COURIER]: [
      { icon: "mail", title: "Inquiry", desc: "Reply to entrepreneur delivery pricing quotes.", action: "Inquiry", path: "/inquiries/inbox" },
      { icon: "circle-dollar-sign", title: "Package Plans", desc: "Publish delivery package rates.", action: "Plans", path: "/profile/pricing" },
      { icon: "truck", title: "Edit Profile", desc: "Update coverage and fleet details.", action: "Edit", path: "/profile" },
      { icon: "users", title: "Browse Users", desc: "Find clients who need logistics.", action: "Browse", path: "/find/users" },
      { icon: "shopping-cart", title: "Marketplace", desc: "Track product demand nearby.", action: "Shop", path: "/marketplace" },
      { icon: "handshake", title: "Connections", desc: "Manage your delivery network.", action: "Open", path: "/connections" },
      { icon: "message-square", title: "Messages", desc: "Coordinate with clients.", action: "Inbox", path: "/messages" },
      { icon: "search", title: "Discover", desc: "Find businesses that need delivery.", action: "Browse", path: "/discover" },
      { icon: "star", title: "Get Verified", desc: "Upload documents for verification.", action: "Verify", path: "/profile" },
    ],
  };

  return cardsByRole[normalized] ?? [
    { icon: "user", title: "Edit Profile", desc: "Keep your profile up to date.", action: "Edit", path: "/profile" },
    { icon: "search", title: "Find Mentors", desc: "Search mentor matches.", action: "Browse", path: "/find/mentors" },
    { icon: "store", title: "Explore Vendors", desc: "Find the right vendors for your needs.", action: "Explore", path: "/find/vendors" },
    { icon: "shopping-cart", title: "Marketplace", desc: "Browse products and place orders.", action: "Shop", path: "/marketplace" },
  ];
}

/** Extra launch tiles for role home — beyond primary action cards. */
export function getInquiryDashboardPath(role, isSuperAdmin) {
  if (isAdminRole(role, isSuperAdmin)) return "/inquiries/inbox";
  const normalized = normalizeRole(role);
  if (normalized === ROLES.ENTREPRENEUR || normalized === ROLES.USER) {
    return "/inquiries/mine";
  }
  if (
    normalized === ROLES.VENDOR ||
    normalized === ROLES.MENTOR ||
    normalized === ROLES.MARKETING ||
    normalized === ROLES.COURIER
  ) {
    return "/inquiries/inbox";
  }
  return "/inquiries/mine";
}

export function getLaunchTiles(role, isSuperAdmin) {
  if (isAdminRole(role, isSuperAdmin)) {
    return [
      { icon: "shield-check", title: "Verifications", desc: "Approve providers", path: "/verification/approvals", accent: "blue" },
      { icon: "users", title: "Manage Users", desc: "Directory & roles", path: "/users", accent: "navy" },
      { icon: "package", title: "All Products", desc: "Catalog control", path: "/products/manage", accent: "slate" },
      { icon: "alert-triangle", title: "Inventory", desc: "Stock & alerts", path: "/products/inventory", accent: "amber" },
      { icon: "shopping-cart", title: "Orders", desc: "Payment reviews", path: "/products/orders", accent: "teal" },
      { icon: "trending-up", title: "Reports", desc: "Generate and export", path: "/reports", accent: "sky" },
      { icon: "search", title: "Browse People", desc: "Discover network", path: "/discover", accent: "cyan" },
      { icon: "mail", title: "Support inquiries", desc: "Contact Us messages", path: "/inquiries/inbox", accent: "indigo" },
      { icon: "bell", title: "Broadcast", desc: "Send notices", path: "/notifications/send", accent: "rose" },
    ];
  }

  return getActionCards(role).map((card, i) => ({
    icon: card.icon,
    title: card.title,
    desc: card.desc,
    path: card.path,
    accent: ["blue", "navy", "teal", "amber", "sky", "emerald"][i % 6],
  }));
}
