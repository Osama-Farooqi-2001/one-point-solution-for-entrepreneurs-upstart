import React from "react";
import { VIEW_KEYS } from "../constants/views";
import AccessDenied from "../components/common/AccessDenied";
import DashboardHomeView from "./DashboardHomeView";
import UsersListView from "./users/UsersListView";
import AddUserView from "./users/AddUserView";
import UserRolesView from "./users/UserRolesView";
import AdminUserProfileView from "./users/AdminUserProfileView";
import NotificationsListView from "./notifications/NotificationsListView";
import SendNotificationView from "./notifications/SendNotificationView";
import ProfileView from "./profile/ProfileView";
import ProfileSettingsView from "./profile/ProfileSettingsView";
import PricingView from "./profile/PricingView";
import FindVendorsView from "./connections/FindVendorsView";
import FindMentorsView from "./connections/FindMentorsView";
import FindMarketingView from "./connections/FindMarketingView";
import FindCourierView from "./connections/FindCourierView";
import MentorBookView from "./connections/MentorBookView";
import MentorHubView from "./connections/MentorHubView";
import SessionsBookingsView from "./connections/SessionsBookingsView";
import FindUsersView from "./connections/FindUsersView";
import FavoritesView from "./connections/FavoritesView";
import MyConnectionsView from "./connections/MyConnectionsView";
import ConnectionRequestsView from "./connections/ConnectionRequestsView";
import PublicProfileView from "./connections/PublicProfileView";
import { isAdminRole } from "../constants/roles";
import MentorAvailabilityView from "./bookings/MentorAvailabilityView";
import MarketingPackagesView from "./marketing/MarketingPackagesView";
import AdminServiceOfferingsView from "./admin/AdminServiceOfferingsView";
import ComparePricesView from "./compare/ComparePricesView";
import NonVerifiedView from "./verification/NonVerifiedView";
import VerificationAllView from "./verification/VerificationAllView";
import VerificationApprovalsView from "./verification/VerificationApprovalsView";
import ReportsHubView from "./reports/ReportsHubView";
import MessagesInboxView from "./messages/MessagesInboxView";
import MarketplaceView from "./marketplace/MarketplaceView";
import MarketplaceProductView from "./marketplace/MarketplaceProductView";
import OrdersView from "./orders/OrdersView";
import OrderDetailsView from "./orders/OrderDetailsView";
import CartView from "./cart/CartView";
import CheckoutView from "./cart/CheckoutView";
import ProductsDashboardView from "./products/ProductsDashboardView";
import ProductsManageView from "./products/ProductsManageView";
import ProductFormView from "./products/ProductFormView";
import ProductDetailView from "./products/ProductDetailView";
import ProductsInventoryView from "./products/ProductsInventoryView";
import ProductOrdersView from "./products/ProductOrdersView";
import ProductApprovalsView from "./products/ProductApprovalsView";

const VIEW_LABELS = {
  [VIEW_KEYS.USERS]: "Manage Users",
  [VIEW_KEYS.USERS_ADD]: "Add User",
  [VIEW_KEYS.USERS_ROLES]: "User Roles",
  [VIEW_KEYS.ADMIN_USER_PROFILE]: "User Profile",
  [VIEW_KEYS.NOTIFICATIONS]: "Notifications",
  [VIEW_KEYS.NOTIFICATIONS_SEND]: "Send Notification",
  [VIEW_KEYS.VERIFICATION_NON_VERIFIED]: "Unverified Users",
  [VIEW_KEYS.VERIFICATION_ALL]: "Verification Records",
  [VIEW_KEYS.VERIFICATION_APPROVALS]: "Verification Approvals",
  [VIEW_KEYS.REPORTS]: "Reports",
  [VIEW_KEYS.REPORTS_USERS]: "Reports",
  [VIEW_KEYS.REPORTS_VENDORS]: "Reports",
  [VIEW_KEYS.REPORTS_MENTORS]: "Reports",
  [VIEW_KEYS.PROFILE]: "Profile",
  [VIEW_KEYS.PROFILE_SETTINGS]: "Account Settings",
  [VIEW_KEYS.PROFILE_PRICING]: "Package Plans",
  [VIEW_KEYS.DISCOVER]: "Discover",
  [VIEW_KEYS.COMPARE_PRICES]: "Compare Prices",
  [VIEW_KEYS.FIND_VENDORS]: "Find Vendors",
  [VIEW_KEYS.FIND_MENTORS]: "Find Mentors",
  [VIEW_KEYS.FIND_MARKETING]: "Find Marketing",
  [VIEW_KEYS.FIND_COURIER]: "Find Couriers",
  [VIEW_KEYS.MENTOR_BOOK]: "Book Sessions",
  [VIEW_KEYS.MENTOR_HUB]: "Mentor Hub",
  [VIEW_KEYS.MENTOR_SESSIONS]: "Sessions Bookings",
  [VIEW_KEYS.FIND_USERS]: "Browse Users",
  [VIEW_KEYS.FAVORITES]: "Favorites",
  [VIEW_KEYS.MY_CONNECTIONS]: "My Connections",
  [VIEW_KEYS.CONNECTION_REQUESTS]: "Connection Requests",
  [VIEW_KEYS.PUBLIC_PROFILE]: "Provider Profile",
  [VIEW_KEYS.MY_INQUIRIES]: "Inbox",
  [VIEW_KEYS.INQUIRY_INBOX]: "Inbox",
  [VIEW_KEYS.MENTOR_AVAILABILITY]: "My Availability",
  [VIEW_KEYS.MARKETING_PACKAGES]: "Marketing packages",
  [VIEW_KEYS.SERVICES_ADMIN]: "Service offerings",
  [VIEW_KEYS.MESSAGES]: "Inbox",
  [VIEW_KEYS.MARKETPLACE]: "Marketplace",
  [VIEW_KEYS.MARKETPLACE_PRODUCT]: "Product",
  [VIEW_KEYS.ORDERS]: "My Orders",
  [VIEW_KEYS.ORDER_DETAILS]: "Order Details",
  [VIEW_KEYS.CART]: "Cart",
  [VIEW_KEYS.CHECKOUT]: "Checkout",
  [VIEW_KEYS.PRODUCTS]: "Marketplace",
  [VIEW_KEYS.PRODUCTS_NEW]: "Product Form",
  [VIEW_KEYS.PRODUCTS_MANAGE]: "My Products",
  [VIEW_KEYS.PRODUCTS_INVENTORY]: "Inventory",
  [VIEW_KEYS.PRODUCTS_ORDERS]: "Product Orders",
  [VIEW_KEYS.PRODUCTS_DETAIL]: "Product Details",
  [VIEW_KEYS.PRODUCTS_APPROVALS]: "Product Approvals",
};

function GuardedView({ viewKey, canAccessView, children, fill = false }) {
  if (!canAccessView(viewKey)) {
    return <AccessDenied viewName={VIEW_LABELS[viewKey]} />;
  }
  if (fill) {
    return <div className="flex min-h-0 w-full flex-1 flex-col">{children}</div>;
  }
  return children;
}

export default function DashboardContentRouter({
  currentView,
  viewParams,
  auth,
  stats,
  onNavigate,
  navigateToView,
  canAccessView,
  onStatsRefresh,
}) {
  const openProfile = (viewKey, params) => navigateToView(viewKey, params);

  switch (currentView) {
    case VIEW_KEYS.DASHBOARD:
      return (
        <GuardedView viewKey={VIEW_KEYS.DASHBOARD} canAccessView={canAccessView} fill>
          <DashboardHomeView
            auth={auth}
            stats={stats}
            onNavigate={onNavigate}
            navigateToView={navigateToView}
          />
        </GuardedView>
      );
    case VIEW_KEYS.USERS:
      return (
        <GuardedView viewKey={VIEW_KEYS.USERS} canAccessView={canAccessView}>
          <UsersListView
            onOpenProfile={openProfile}
            onNavigate={onNavigate}
            navigateToView={navigateToView}
            viewParams={viewParams}
          />
        </GuardedView>
      );
    case VIEW_KEYS.ADMIN_USER_PROFILE:
      return (
        <GuardedView viewKey={VIEW_KEYS.ADMIN_USER_PROFILE} canAccessView={canAccessView}>
          <AdminUserProfileView
            userId={viewParams?.userId}
            navigateToView={navigateToView}
            onStatsRefresh={onStatsRefresh}
          />
        </GuardedView>
      );
    case VIEW_KEYS.USERS_ADD:
      return (
        <GuardedView viewKey={VIEW_KEYS.USERS_ADD} canAccessView={canAccessView}>
          <AddUserView onNavigate={onNavigate} navigateToView={navigateToView} />
        </GuardedView>
      );
    case VIEW_KEYS.USERS_ROLES:
      return (
        <GuardedView viewKey={VIEW_KEYS.USERS_ROLES} canAccessView={canAccessView}>
          <UserRolesView />
        </GuardedView>
      );
    case VIEW_KEYS.NOTIFICATIONS:
      return (
        <GuardedView viewKey={VIEW_KEYS.NOTIFICATIONS} canAccessView={canAccessView}>
          <NotificationsListView onNavigate={onNavigate} />
        </GuardedView>
      );
    case VIEW_KEYS.NOTIFICATIONS_SEND:
      return (
        <GuardedView viewKey={VIEW_KEYS.NOTIFICATIONS_SEND} canAccessView={canAccessView}>
          <SendNotificationView />
        </GuardedView>
      );
    case VIEW_KEYS.PROFILE:
      return (
        <GuardedView viewKey={VIEW_KEYS.PROFILE} canAccessView={canAccessView}>
          <ProfileView
            username={auth.username}
            role={auth.role}
            isSuperAdmin={auth.isSuperAdmin}
          />
        </GuardedView>
      );
    case VIEW_KEYS.PROFILE_SETTINGS:
      return (
        <GuardedView viewKey={VIEW_KEYS.PROFILE_SETTINGS} canAccessView={canAccessView}>
          <ProfileSettingsView
            role={auth.role}
            isSuperAdmin={auth.isSuperAdmin}
            navigateToView={navigateToView}
          />
        </GuardedView>
      );
    case VIEW_KEYS.PROFILE_PRICING:
      return (
        <GuardedView viewKey={VIEW_KEYS.PROFILE_PRICING} canAccessView={canAccessView}>
          <PricingView />
        </GuardedView>
      );
    case VIEW_KEYS.DISCOVER:
      return (
        <GuardedView viewKey={VIEW_KEYS.DISCOVER} canAccessView={canAccessView}>
          <FindUsersView onOpenProfile={openProfile} navigateToView={navigateToView} />
        </GuardedView>
      );
    case VIEW_KEYS.COMPARE_PRICES:
      return (
        <GuardedView viewKey={VIEW_KEYS.COMPARE_PRICES} canAccessView={canAccessView}>
          <ComparePricesView
            navigateToView={navigateToView}
            onOpenProfile={openProfile}
          />
        </GuardedView>
      );
    case VIEW_KEYS.FIND_VENDORS:
      return (
        <GuardedView viewKey={VIEW_KEYS.FIND_VENDORS} canAccessView={canAccessView}>
          <FindVendorsView onOpenProfile={openProfile} navigateToView={navigateToView} />
        </GuardedView>
      );
    case VIEW_KEYS.FIND_MENTORS:
      return (
        <GuardedView viewKey={VIEW_KEYS.FIND_MENTORS} canAccessView={canAccessView}>
          <FindMentorsView onOpenProfile={openProfile} navigateToView={navigateToView} />
        </GuardedView>
      );
    case VIEW_KEYS.FIND_MARKETING:
      return (
        <GuardedView viewKey={VIEW_KEYS.FIND_MARKETING} canAccessView={canAccessView}>
          <FindMarketingView onOpenProfile={openProfile} navigateToView={navigateToView} />
        </GuardedView>
      );
    case VIEW_KEYS.FIND_COURIER:
      return (
        <GuardedView viewKey={VIEW_KEYS.FIND_COURIER} canAccessView={canAccessView}>
          <FindCourierView onOpenProfile={openProfile} navigateToView={navigateToView} />
        </GuardedView>
      );
    case VIEW_KEYS.MENTOR_BOOK:
      return (
        <GuardedView viewKey={VIEW_KEYS.MENTOR_BOOK} canAccessView={canAccessView}>
          <MentorBookView
            navigateToView={navigateToView}
            currentUserRole={auth.role}
          />
        </GuardedView>
      );
    case VIEW_KEYS.MENTOR_HUB:
      return (
        <GuardedView viewKey={VIEW_KEYS.MENTOR_HUB} canAccessView={canAccessView}>
          <MentorHubView
            onOpenProfile={openProfile}
            navigateToView={navigateToView}
          />
        </GuardedView>
      );
    case VIEW_KEYS.MENTOR_SESSIONS:
      return (
        <GuardedView viewKey={VIEW_KEYS.MENTOR_SESSIONS} canAccessView={canAccessView}>
          <SessionsBookingsView navigateToView={navigateToView} />
        </GuardedView>
      );
    case VIEW_KEYS.FIND_USERS:
      return (
        <GuardedView viewKey={VIEW_KEYS.DISCOVER} canAccessView={canAccessView}>
          <FindUsersView onOpenProfile={openProfile} navigateToView={navigateToView} />
        </GuardedView>
      );
    case VIEW_KEYS.MESSAGES:
      return (
        <GuardedView viewKey={VIEW_KEYS.MESSAGES} canAccessView={canAccessView} fill>
          <MessagesInboxView viewParams={viewParams} auth={auth} />
        </GuardedView>
      );
    case VIEW_KEYS.MARKETPLACE:
      return (
        <GuardedView viewKey={VIEW_KEYS.MARKETPLACE} canAccessView={canAccessView}>
          <MarketplaceView navigateToView={navigateToView} auth={auth} />
        </GuardedView>
      );
    case VIEW_KEYS.MARKETPLACE_PRODUCT:
      return (
        <GuardedView viewKey={VIEW_KEYS.MARKETPLACE_PRODUCT} canAccessView={canAccessView}>
          <MarketplaceProductView
            key={viewParams?.productId}
            viewParams={viewParams}
            navigateToView={navigateToView}
            auth={auth}
          />
        </GuardedView>
      );
    case VIEW_KEYS.ORDERS:
      return (
        <GuardedView viewKey={VIEW_KEYS.ORDERS} canAccessView={canAccessView}>
          <OrdersView navigateToView={navigateToView} auth={auth} />
        </GuardedView>
      );
    case VIEW_KEYS.ORDER_DETAILS:
      return (
        <GuardedView viewKey={VIEW_KEYS.ORDER_DETAILS} canAccessView={canAccessView}>
          <OrderDetailsView
            viewParams={viewParams}
            navigateToView={navigateToView}
            auth={auth}
          />
        </GuardedView>
      );
    case VIEW_KEYS.CART:
      return (
        <GuardedView viewKey={VIEW_KEYS.CART} canAccessView={canAccessView}>
          <CartView navigateToView={navigateToView} viewParams={viewParams} auth={auth} />
        </GuardedView>
      );
    case VIEW_KEYS.CHECKOUT:
      return (
        <GuardedView viewKey={VIEW_KEYS.CHECKOUT} canAccessView={canAccessView}>
          <CheckoutView navigateToView={navigateToView} viewParams={viewParams} auth={auth} />
        </GuardedView>
      );
    case VIEW_KEYS.PRODUCTS:
      return (
        <GuardedView viewKey={VIEW_KEYS.PRODUCTS} canAccessView={canAccessView}>
          <ProductsDashboardView
            navigateToView={navigateToView}
            viewParams={viewParams}
            auth={auth}
          />
        </GuardedView>
      );
    case VIEW_KEYS.PRODUCTS_MANAGE:
      return (
        <GuardedView viewKey={VIEW_KEYS.PRODUCTS_MANAGE} canAccessView={canAccessView}>
          <ProductsManageView
            navigateToView={navigateToView}
            viewParams={viewParams}
            auth={auth}
          />
        </GuardedView>
      );
    case VIEW_KEYS.PRODUCTS_NEW:
      return (
        <GuardedView viewKey={VIEW_KEYS.PRODUCTS_NEW} canAccessView={canAccessView}>
          <ProductFormView
            key={viewParams?.productId ?? "new"}
            navigateToView={navigateToView}
            viewParams={viewParams}
            auth={auth}
          />
        </GuardedView>
      );
    case VIEW_KEYS.PRODUCTS_DETAIL:
      return (
        <GuardedView viewKey={VIEW_KEYS.PRODUCTS_DETAIL} canAccessView={canAccessView}>
          <ProductDetailView
            key={viewParams?.productId}
            navigateToView={navigateToView}
            viewParams={viewParams}
            auth={auth}
          />
        </GuardedView>
      );
    case VIEW_KEYS.PRODUCTS_INVENTORY:
      return (
        <GuardedView viewKey={VIEW_KEYS.PRODUCTS_INVENTORY} canAccessView={canAccessView}>
          <ProductsInventoryView
            navigateToView={navigateToView}
            viewParams={viewParams}
            auth={auth}
          />
        </GuardedView>
      );
    case VIEW_KEYS.PRODUCTS_ORDERS:
      return (
        <GuardedView viewKey={VIEW_KEYS.PRODUCTS_ORDERS} canAccessView={canAccessView}>
          <ProductOrdersView
            navigateToView={navigateToView}
            viewParams={viewParams}
            auth={auth}
          />
        </GuardedView>
      );
    case VIEW_KEYS.PRODUCTS_APPROVALS:
      return (
        <GuardedView viewKey={VIEW_KEYS.PRODUCTS_APPROVALS} canAccessView={canAccessView}>
          <ProductApprovalsView
            navigateToView={navigateToView}
            viewParams={viewParams}
            auth={auth}
          />
        </GuardedView>
      );
    case VIEW_KEYS.FAVORITES:
      return (
        <GuardedView viewKey={VIEW_KEYS.FAVORITES} canAccessView={canAccessView}>
          <FavoritesView onOpenProfile={openProfile} />
        </GuardedView>
      );
    case VIEW_KEYS.MY_CONNECTIONS:
      return (
        <GuardedView viewKey={VIEW_KEYS.MY_CONNECTIONS} canAccessView={canAccessView}>
          <MyConnectionsView />
        </GuardedView>
      );
    case VIEW_KEYS.CONNECTION_REQUESTS:
      return (
        <GuardedView viewKey={VIEW_KEYS.CONNECTION_REQUESTS} canAccessView={canAccessView}>
          <ConnectionRequestsView />
        </GuardedView>
      );
    case VIEW_KEYS.PUBLIC_PROFILE:
      return (
        <GuardedView viewKey={VIEW_KEYS.PUBLIC_PROFILE} canAccessView={canAccessView}>
          <PublicProfileView
            userId={viewParams?.userId}
            currentUserRole={auth.role}
            navigateToView={navigateToView}
          />
        </GuardedView>
      );
    case VIEW_KEYS.MY_INQUIRIES:
      return (
        <GuardedView viewKey={VIEW_KEYS.MY_INQUIRIES} canAccessView={canAccessView} fill>
          <MessagesInboxView
            auth={auth}
            viewParams={{ ...viewParams, filter: viewParams?.filter || "deal" }}
          />
        </GuardedView>
      );
    case VIEW_KEYS.INQUIRY_INBOX:
      return (
        <GuardedView viewKey={VIEW_KEYS.INQUIRY_INBOX} canAccessView={canAccessView} fill>
          <MessagesInboxView
            auth={auth}
            viewParams={{
              ...viewParams,
              filter:
                viewParams?.filter ||
                (isAdminRole(auth.role, auth.isSuperAdmin) ? "support" : "deal"),
            }}
          />
        </GuardedView>
      );
    case VIEW_KEYS.MENTOR_AVAILABILITY:
      return (
        <GuardedView viewKey={VIEW_KEYS.MENTOR_AVAILABILITY} canAccessView={canAccessView}>
          <MentorAvailabilityView />
        </GuardedView>
      );
    case VIEW_KEYS.MARKETING_PACKAGES:
      return (
        <GuardedView viewKey={VIEW_KEYS.MARKETING_PACKAGES} canAccessView={canAccessView}>
          <MarketingPackagesView
            navigateToView={navigateToView}
            onOpenProfile={openProfile}
            currentUserRole={auth.role}
          />
        </GuardedView>
      );
    case VIEW_KEYS.SERVICES_ADMIN:
      return (
        <GuardedView viewKey={VIEW_KEYS.SERVICES_ADMIN} canAccessView={canAccessView}>
          <AdminServiceOfferingsView />
        </GuardedView>
      );
    case VIEW_KEYS.VERIFICATION_NON_VERIFIED:
      return (
        <GuardedView viewKey={VIEW_KEYS.VERIFICATION_NON_VERIFIED} canAccessView={canAccessView}>
          <NonVerifiedView navigateToView={navigateToView} />
        </GuardedView>
      );
    case VIEW_KEYS.VERIFICATION_ALL:
      return (
        <GuardedView viewKey={VIEW_KEYS.VERIFICATION_ALL} canAccessView={canAccessView}>
          <VerificationAllView navigateToView={navigateToView} />
        </GuardedView>
      );
    case VIEW_KEYS.VERIFICATION_APPROVALS:
      return (
        <GuardedView viewKey={VIEW_KEYS.VERIFICATION_APPROVALS} canAccessView={canAccessView}>
          <VerificationApprovalsView navigateToView={navigateToView} />
        </GuardedView>
      );
    case VIEW_KEYS.REPORTS:
    case VIEW_KEYS.REPORTS_USERS:
    case VIEW_KEYS.REPORTS_VENDORS:
    case VIEW_KEYS.REPORTS_MENTORS:
      return (
        <GuardedView viewKey={VIEW_KEYS.REPORTS} canAccessView={canAccessView}>
          <ReportsHubView auth={auth} viewParams={viewParams} navigateToView={navigateToView} />
        </GuardedView>
      );
    default:
      return (
        <GuardedView viewKey={VIEW_KEYS.DASHBOARD} canAccessView={canAccessView}>
          <DashboardHomeView
            auth={auth}
            stats={stats}
            onNavigate={onNavigate}
            navigateToView={navigateToView}
          />
        </GuardedView>
      );
  }
}
