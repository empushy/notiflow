import React, { Suspense, lazy, useEffect } from "react";
import { Routes, Route, useLocation, Navigate } from "react-router-dom";

import "./css/style.css";

import "./charts/ChartjsConfig";

// Import pages
import PageViews from "./analytics/PageViews";
import Dashboard from "./pages/Dashboard";
import Home from "./pages/Home";
import Search from "./pages/Search";
import Auth from "./pages/Auth";
import Analytics from "./pages/Analytics";
import Fintech from "./pages/Fintech";
import Customers from "./pages/ecommerce/Customers";
import Orders from "./pages/ecommerce/Orders";
import Invoices from "./pages/ecommerce/Invoices";
import Shop from "./pages/ecommerce/Shop";
import Shop2 from "./pages/ecommerce/Shop2";
import Product from "./pages/ecommerce/Product";
import Cart from "./pages/ecommerce/Cart";
import Cart2 from "./pages/ecommerce/Cart2";
import Cart3 from "./pages/ecommerce/Cart3";
import Pay from "./pages/ecommerce/Pay";
import Campaigns from "./pages/Campaigns";
import UsersTabs from "./pages/community/UsersTabs";
import UsersTiles from "./pages/community/UsersTiles";
import Profile from "./pages/community/Profile";
import Feed from "./pages/community/Feed";
import Forum from "./pages/community/Forum";
import ForumPost from "./pages/community/ForumPost";
import Meetups from "./pages/community/Meetups";
import MeetupsPost from "./pages/community/MeetupsPost";
import CreditCards from "./pages/finance/CreditCards";
import Transactions from "./pages/finance/Transactions";
import TransactionDetails from "./pages/finance/TransactionDetails";
import JobListing from "./pages/job/JobListing";
import JobPost from "./pages/job/JobPost";
import CompanyProfile from "./pages/job/CompanyProfile";
import Messages from "./pages/Messages";
import TasksKanban from "./pages/tasks/TasksKanban";
import TasksList from "./pages/tasks/TasksList";
import Inbox from "./pages/Inbox";
import Calendar from "./pages/Calendar";
import Account from "./pages/settings/Account";
import Notifications from "./pages/settings/Notifications";
import Apps from "./pages/settings/Apps";
import Plans from "./pages/settings/Plans";
import Billing from "./pages/settings/Billing";
import Feedback from "./pages/settings/Feedback";
import ApiKeys from "./pages/settings/ApiKeys";
import Changelog from "./pages/utility/Changelog";
import Roadmap from "./pages/utility/Roadmap";
import Faqs from "./pages/utility/Faqs";
import EmptyState from "./pages/utility/EmptyState";
import PageNotFound from "./pages/utility/PageNotFound";
import Signin from "./pages/Signin";
import Signup from "./pages/Signup";
import ResetPassword from "./pages/ResetPassword";
import Onboarding01 from "./pages/Onboarding01";
import Onboarding02 from "./pages/Onboarding02";
import Onboarding03 from "./pages/Onboarding03";
import Onboarding04 from "./pages/Onboarding04";
import ButtonPage from "./pages/component/ButtonPage";
import FormPage from "./pages/component/FormPage";
import DropdownPage from "./pages/component/DropdownPage";
import AlertPage from "./pages/component/AlertPage";
import ModalPage from "./pages/component/ModalPage";
import PaginationPage from "./pages/component/PaginationPage";
import TabsPage from "./pages/component/TabsPage";
import BreadcrumbPage from "./pages/component/BreadcrumbPage";
import BadgePage from "./pages/component/BadgePage";
import AvatarPage from "./pages/component/AvatarPage";
import TooltipPage from "./pages/component/TooltipPage";
import AccordionPage from "./pages/component/AccordionPage";
import IconsPage from "./pages/component/IconsPage";
import About from "./pages/About";
import Newsletter from "./pages/Newsletter";
import CampaignInsights from "./pages/CampaignInsights";
import BrandInsights from "./pages/BrandInsights";
import Pricing from "./pages/Pricing";
import ThisWeek from "./pages/push/ThisWeek";
import BrandPushes from "./pages/push/BrandPushes";
import Alerts from "./pages/push/Alerts";
import { FEATURE_PUSH_ALERTS, FEATURE_PUSH_PAGES } from "./utils/pushSnapshot";
import Tracker from "./pages/push/Tracker";
import TrackerDigest from "./pages/push/TrackerDigest";
import { FEATURE_TRACKER } from "./utils/tracker";
import { FEATURE_TRACKER_BILLING } from "./utils/billing";
import TrackerPricing from "./pages/TrackerPricing";
import ToolsHub from "./pages/tools/ToolsHub";
import ToolDecoder from "./pages/tools/Decoder";
import ToolPreview from "./pages/tools/Preview";
import ToolGrade from "./pages/tools/Grade";
import ToolSendTimes from "./pages/tools/SendTimes";
import ToolRetailCalendar from "./pages/tools/RetailCalendar";
import ToolEmojiCheck from "./pages/tools/EmojiCheck";
import StateOfPush from "./pages/StateOfPush";
import { FEATURE_STATE_OF_PUSH } from "./utils/stateOfPush";
import ToolGlance from "./pages/tools/Glance";
import { FEATURE_GLANCE } from "./utils/glance";
// Partner kit: the env check is inline so a build with the flag off drops the page and its copy from the bundle.
const FEATURE_PARTNER_KIT = import.meta.env.VITE_FEATURE_PARTNER_KIT === "1";
const PartnerBenchmarkDocs = FEATURE_PARTNER_KIT ? lazy(() => import("./pages/partner/BenchmarkDocs")) : null;
// Sales demo dashboard (M5): same inline pattern; the page needs a demo key and the API's DEMO_ENABLED.
const FEATURE_DEMO = import.meta.env.VITE_FEATURE_DEMO === "1";
const SalesDemo = FEATURE_DEMO ? lazy(() => import("./pages/demo/Demo")) : null;
// /methodology (trust pack, item tv-7): same inline pattern; off unless VITE_FEATURE_METHODOLOGY = 1.
const FEATURE_METHODOLOGY = import.meta.env.VITE_FEATURE_METHODOLOGY === "1";
const Methodology = FEATURE_METHODOLOGY ? lazy(() => import("./pages/Methodology")) : null;

// Import components
import ProtectedRoute from "./components/ProtectedRoute";
import EmpushyBackground from "./components/EmpushyBackground";
import { WatchlistHome, WatchlistBrand } from "./pages/Watchlist";
import { FEATURE_WATCHLIST } from "./utils/watchlist";

// Dev-only preview of the watchlist with synthetic data (/watchlist?preview=1); production builds always sign in.
const WatchlistGate = ({ children }) =>
  import.meta.env.DEV && new URLSearchParams(window.location.search).get("preview") ? children : <ProtectedRoute>{children}</ProtectedRoute>;
import CopyCheckPage from "./pages/tracker/CopyCheckPage";
import { FEATURE_COPY_CHECK } from "./utils/trackerTools";

function App() {
  const location = useLocation();
  const mutedBgRoutePrefixes = [
    "/home",
    "/search",
    "/campaign-insights",
    "/campaign_insights",
    "/brand-insights",
    "/brand_insights",
    "/settings",
    "/tracker",
    "/tools",
    ...(FEATURE_STATE_OF_PUSH ? ["/state-of-push"] : []),
    ...(FEATURE_PARTNER_KIT ? ["/partner"] : []),
    ...(FEATURE_DEMO ? ["/demo"] : []),
    ...(FEATURE_METHODOLOGY ? ["/methodology"] : []),
    ...(FEATURE_TRACKER_BILLING ? ["/pricing"] : []),
    "/watchlist",
  ];
  const muteBackground = mutedBgRoutePrefixes.some((prefix) =>
    location.pathname.startsWith(prefix)
  );

  useEffect(() => {
    document.querySelector("html").style.scrollBehavior = "auto";
    window.scroll({ top: 0 });
    document.querySelector("html").style.scrollBehavior = "";
  }, [location.pathname]); // triggered on route change

  return (
    <div className="empushy-shell">
      <EmpushyBackground muted={muteBackground} />
      <div className="empushy-content">
        <PageViews />
        <Routes>
        {/* Public routes */}
        <Route exact path="/" element={<Dashboard />} />
        <Route exact path="/auth" element={<Auth />} />
        <Route exact path="/about" element={<About />} />
        <Route exact path="/newsletter" element={<Newsletter />} />
        {/* Paid tracker pricing replaces the old page only when VITE_FEATURE_TRACKER_BILLING = 1 */}
        <Route exact path="/pricing" element={FEATURE_TRACKER_BILLING ? <TrackerPricing /> : <Pricing />} />
        {/* Public push pages, off unless VITE_FEATURE_PUSH_PAGES / VITE_FEATURE_PUSH_ALERTS = 1 */}
        {FEATURE_PUSH_PAGES && <Route exact path="/this-week" element={<ThisWeek />} />}
        {FEATURE_PUSH_PAGES && <Route path="/brand/:slug" element={<BrandPushes />} />}
        {FEATURE_PUSH_ALERTS && <Route exact path="/alerts" element={<Alerts />} />}
        {/* Competitor tracker (sign-in + API allowlist), off unless VITE_FEATURE_TRACKER = 1 */}
        {FEATURE_TRACKER && <Route exact path="/tracker" element={<Tracker />} />}
        {FEATURE_TRACKER && <Route exact path="/tracker/digest" element={<TrackerDigest />} />}

        {/* Free tools (public, no sign-in) */}
        <Route exact path="/tools" element={<ToolsHub />} />
        <Route exact path="/tools/decoder" element={<ToolDecoder />} />
        <Route exact path="/tools/preview" element={<ToolPreview />} />
        <Route exact path="/tools/grade" element={<ToolGrade />} />
        <Route exact path="/tools/send-times" element={<ToolSendTimes />} />
        <Route exact path="/tools/calendar" element={<ToolRetailCalendar />} />
        <Route exact path="/tools/emoji" element={<ToolEmojiCheck />} />
        {/* State of App Push 2026 report landing page, off unless VITE_FEATURE_STATE_OF_PUSH = 1 */}
        {FEATURE_STATE_OF_PUSH && <Route exact path="/state-of-push" element={<StateOfPush />} />}
        {/* "See your push on 5 surfaces", off unless VITE_FEATURE_GLANCE = 1 (not listed on /tools) */}
        {FEATURE_GLANCE && <Route exact path="/tools/glance" element={<ToolGlance />} />}
        {/* Vendor partner kit: benchmark API docs + widget demo, off unless VITE_FEATURE_PARTNER_KIT = 1 */}
        {FEATURE_PARTNER_KIT && <Route exact path="/partner/benchmark-api" element={<Suspense fallback={null}><PartnerBenchmarkDocs /></Suspense>} />}
        {/* Live demo dashboard for sales calls (read-only, demo key), off unless VITE_FEATURE_DEMO = 1 */}
        {FEATURE_DEMO && <Route exact path="/demo" element={<Suspense fallback={null}><SalesDemo /></Suspense>} />}
        {/* Methodology page (how the data is built, coverage scoring, privacy), off unless VITE_FEATURE_METHODOLOGY = 1 */}
        {FEATURE_METHODOLOGY && <Route exact path="/methodology" element={<Suspense fallback={null}><Methodology /></Suspense>} />}
        {/* Tracker copy check, off unless VITE_FEATURE_TRACKER and VITE_FEATURE_COPY_CHECK = 1 */}
        {FEATURE_TRACKER && FEATURE_COPY_CHECK && <Route exact path="/tracker/copy-check" element={<CopyCheckPage />} />}

        {/* Protected routes */}
        <Route
          path="/home"
          element={
            <ProtectedRoute>
              <Home />
            </ProtectedRoute>
          }
        />
        <Route
          path="/search"
          element={
            <ProtectedRoute>
              <Search />
            </ProtectedRoute>
          }
        />
        <Route
          path="/campaign-insights"
          element={
            <ProtectedRoute>
              <CampaignInsights />
            </ProtectedRoute>
          }
        />
        <Route
          path="/brand-insights"
          element={
            <ProtectedRoute>
              <BrandInsights />
            </ProtectedRoute>
          }
        />

        {FEATURE_WATCHLIST ? (
          <>
            <Route path="/watchlist" element={<WatchlistGate><WatchlistHome /></WatchlistGate>} />
            <Route path="/watchlist/:slug" element={<WatchlistGate><WatchlistBrand /></WatchlistGate>} />
          </>
        ) : null}

        {/* Other routes */}
        <Route path="/dashboard/analytics" element={<Analytics />} />
        <Route path="/dashboard/fintech" element={<Fintech />} />
        <Route path="/ecommerce/customers" element={<Customers />} />
        <Route path="/ecommerce/orders" element={<Orders />} />
        <Route path="/ecommerce/invoices" element={<Invoices />} />
        <Route path="/ecommerce/shop" element={<Shop />} />
        <Route path="/ecommerce/shop-2" element={<Shop2 />} />
        <Route path="/ecommerce/product" element={<Product />} />
        <Route path="/ecommerce/cart" element={<Cart />} />
        <Route path="/ecommerce/cart-2" element={<Cart2 />} />
        <Route path="/ecommerce/cart-3" element={<Cart3 />} />
        <Route path="/ecommerce/pay" element={<Pay />} />
        <Route path="/campaigns" element={<Campaigns />} />
        <Route path="/community/users-tabs" element={<UsersTabs />} />
        <Route path="/community/users-tiles" element={<UsersTiles />} />
        <Route path="/community/profile" element={<Profile />} />
        <Route path="/community/feed" element={<Feed />} />
        <Route path="/community/forum" element={<Forum />} />
        <Route path="/community/forum-post" element={<ForumPost />} />
        <Route path="/community/meetups" element={<Meetups />} />
        <Route path="/community/meetups-post" element={<MeetupsPost />} />
        <Route path="/finance/cards" element={<CreditCards />} />
        <Route path="/finance/transactions" element={<Transactions />} />
        <Route
          path="/finance/transaction-details"
          element={<TransactionDetails />}
        />
        <Route path="/job/job-listing" element={<JobListing />} />
        <Route path="/job/job-post" element={<JobPost />} />
        <Route path="/job/company-profile" element={<CompanyProfile />} />
        <Route path="/messages" element={<Messages />} />
        <Route path="/tasks/kanban" element={<TasksKanban />} />
        <Route path="/tasks/list" element={<TasksList />} />
        <Route path="/inbox" element={<Inbox />} />
        <Route path="/calendar" element={<Calendar />} />
        <Route path="/settings/account" element={<Account />} />
        <Route path="/settings/notifications" element={<Notifications />} />
        <Route path="/settings/api-keys" element={<ApiKeys />} />
        <Route path="/settings/apps" element={<Apps />} />
        <Route path="/settings/plans" element={<Plans />} />
        <Route path="/settings/billing" element={<Billing />} />
        <Route path="/settings/feedback" element={<Feedback />} />
        <Route path="/utility/changelog" element={<Changelog />} />
        <Route path="/utility/roadmap" element={<Roadmap />} />
        <Route path="/utility/faqs" element={<Faqs />} />
        <Route path="/utility/empty-state" element={<EmptyState />} />
        <Route path="/utility/404" element={<PageNotFound />} />
        {/* core-2: the template sign-in/sign-up pages ("Your Role: Designer", stock photo) are not ours; real sign-in is Auth0 at /auth. */}
        <Route path="/signin" element={<Navigate to="/auth" replace />} />
        <Route path="/signup" element={<Navigate to="/auth" replace />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/onboarding-01" element={<Onboarding01 />} />
        <Route path="/onboarding-02" element={<Onboarding02 />} />
        <Route path="/onboarding-03" element={<Onboarding03 />} />
        <Route path="/onboarding-04" element={<Onboarding04 />} />
        <Route path="/component/button" element={<ButtonPage />} />
        <Route path="/component/form" element={<FormPage />} />
        <Route path="/component/dropdown" element={<DropdownPage />} />
        <Route path="/component/alert" element={<AlertPage />} />
        <Route path="/component/modal" element={<ModalPage />} />
        <Route path="/component/pagination" element={<PaginationPage />} />
        <Route path="/component/tabs" element={<TabsPage />} />
        <Route path="/component/breadcrumb" element={<BreadcrumbPage />} />
        <Route path="/component/badge" element={<BadgePage />} />
        <Route path="/component/avatar" element={<AvatarPage />} />
        <Route path="/component/tooltip" element={<TooltipPage />} />
        <Route path="/component/accordion" element={<AccordionPage />} />
        <Route path="/component/icons" element={<IconsPage />} />
        <Route path="*" element={<PageNotFound />} />
        </Routes>
      </div>
    </div>
  );
}

export default App;
