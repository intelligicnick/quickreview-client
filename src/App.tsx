import { Component, lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { SkipToMain } from './components/SkipToMain';
import { QuickCommerceShell } from './components/quickcommerce/QuickCommerceShell';
import { homePath, useAuth } from './lib/auth';
import { LocationProvider } from './lib/location-context';
import { RequireRestaurantSuite } from './pages/quickcommerce/RequireRestaurantSuite';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { QuickRevisitPage as PublicQuickRevisitPage } from './pages/public/QuickRevisitPage';
import { VerifyEmailPage } from './pages/VerifyEmailPage';
import { LandingPage } from './pages/LandingPage';

const CrmLayout = lazy(() => import('./components/crm/CrmLayout').then((m) => ({ default: m.CrmLayout })));
const RequireCrmOnboarding = lazy(() => import('./pages/crm/RequireCrmOnboarding').then((m) => ({ default: m.RequireCrmOnboarding })));
const AdminShell = lazy(() => import('./components/AdminShell').then((m) => ({ default: m.AdminShell })));
const AppShell = lazy(() => import('./components/AppShell').then((m) => ({ default: m.AppShell })));
const MorePage = lazy(() => import('./components/AppShell').then((m) => ({ default: m.MorePage })));
const AdminHomePage = lazy(() => import('./pages/admin/AdminHomePage').then((m) => ({ default: m.AdminHomePage })));
const AdminLocationsPage = lazy(() => import('./pages/admin/AdminLocationsPage').then((m) => ({ default: m.AdminLocationsPage })));
const AdminUserPage = lazy(() => import('./pages/admin/AdminUserPage').then((m) => ({ default: m.AdminUserPage })));
const AdminContactPage = lazy(() => import('./pages/admin/AdminContactPage').then((m) => ({ default: m.AdminContactPage })));
const AdminHardwareOrdersPage = lazy(() => import('./pages/admin/AdminHardwareOrdersPage').then((m) => ({ default: m.AdminHardwareOrdersPage })));
const AdminPlansPage = lazy(() => import('./pages/admin/AdminPlansPage').then((m) => ({ default: m.AdminPlansPage })));
const AdminStoreCataloguePage = lazy(() => import('./pages/admin/AdminStoreCataloguePage').then((m) => ({ default: m.AdminStoreCataloguePage })));
const AdminPluginsPage = lazy(() => import('./pages/admin/AdminPluginsPage').then((m) => ({ default: m.AdminPluginsPage })));
const AdminQrBatchesPage = lazy(() => import('./pages/admin/AdminQrBatchesPage').then((m) => ({ default: m.AdminQrBatchesPage })));
const AdminActivityPage = lazy(() => import('./pages/admin/AdminActivityPage').then((m) => ({ default: m.AdminActivityPage })));
const AdminCounterSalePage = lazy(() => import('./pages/admin/AdminCounterSalePage').then((m) => ({ default: m.AdminCounterSalePage })));
const AdminSubscriptionsPage = lazy(() => import('./pages/admin/AdminSubscriptionsPage').then((m) => ({ default: m.AdminSubscriptionsPage })));
const AdminUsersPage = lazy(() => import('./pages/admin/AdminUsersPage').then((m) => ({ default: m.AdminUsersPage })));
const BusinessDetailPage = lazy(() => import('./pages/BusinessDetailPage').then((m) => ({ default: m.BusinessDetailPage })));
const BusinessesPage = lazy(() => import('./pages/BusinessesPage').then((m) => ({ default: m.BusinessesPage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const MarketplacePage = lazy(() => import('./pages/MarketplacePage').then((m) => ({ default: m.MarketplacePage })));
const QuickConnectPage = lazy(() => import('./pages/QuickConnectPage').then((m) => ({ default: m.QuickConnectPage })));
const QrCodesPage = lazy(() => import('./pages/QrCodesPage').then((m) => ({ default: m.QrCodesPage })));
const QuickMenuPage = lazy(() => import('./pages/QuickMenuPage').then((m) => ({ default: m.QuickMenuPage })));
const RestaurantLiveTablesPage = lazy(() => import('./pages/quickcommerce/RestaurantLiveTablesPage').then((m) => ({ default: m.RestaurantLiveTablesPage })));
const RestaurantManageTablesPage = lazy(() => import('./pages/quickcommerce/RestaurantManageTablesPage').then((m) => ({ default: m.RestaurantManageTablesPage })));
const RestaurantWaiterPage = lazy(() => import('./pages/quickcommerce/RestaurantWaiterPage').then((m) => ({ default: m.RestaurantWaiterPage })));
const RestaurantSettingsPage = lazy(() => import('./pages/quickcommerce/RestaurantSettingsPage').then((m) => ({ default: m.RestaurantSettingsPage })));
const QuickReviewPage = lazy(() => import('./pages/QuickReviewPage').then((m) => ({ default: m.QuickReviewPage })));
const QuickDesignPage = lazy(() => import('./pages/QuickDesignPage').then((m) => ({ default: m.QuickDesignPage })));
const QuickScanPage = lazy(() => import('./pages/QuickScanPage').then((m) => ({ default: m.QuickScanPage })));
const SubscriptionPage = lazy(() => import('./pages/SubscriptionPage').then((m) => ({ default: m.SubscriptionPage })));
const LocationsPage = lazy(() => import('./pages/LocationsPage').then((m) => ({ default: m.LocationsPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const PluginStorePage = lazy(() => import('./pages/PluginStorePage').then((m) => ({ default: m.PluginStorePage })));
const MyPluginsPage = lazy(() => import('./pages/MyPluginsPage').then((m) => ({ default: m.MyPluginsPage })));
const ReviewPage = lazy(() => import('./pages/public/ReviewPage').then((m) => ({ default: m.ReviewPage })));
const ConnectPage = lazy(() => import('./pages/public/ConnectPage').then((m) => ({ default: m.ConnectPage })));
const ClaimQrPage = lazy(() => import('./pages/public/ClaimQrPage').then((m) => ({ default: m.ClaimQrPage })));
const MenuPage = lazy(() => import('./pages/public/MenuPage').then((m) => ({ default: m.MenuPage })));
const QuickRevisitPage = lazy(() => import('./pages/QuickRevisitPage').then((m) => ({ default: m.QuickRevisitPage })));
const CrmBusinessProfilePage = lazy(() => import('./pages/crm/CrmBusinessProfilePage').then((m) => ({ default: m.CrmBusinessProfilePage })));
const CrmCustomerDetailPage = lazy(() => import('./pages/crm/CrmCustomerDetailPage').then((m) => ({ default: m.CrmCustomerDetailPage })));
const CrmCustomerEditPage = lazy(() => import('./pages/crm/CrmCustomerEditPage').then((m) => ({ default: m.CrmCustomerEditPage })));
const CrmCustomerFormPage = lazy(() => import('./pages/crm/CrmCustomerFormPage').then((m) => ({ default: m.CrmCustomerFormPage })));
const CrmCustomersPage = lazy(() => import('./pages/crm/CrmCustomersPage').then((m) => ({ default: m.CrmCustomersPage })));
const CrmFollowUpFormPage = lazy(() => import('./pages/crm/CrmFollowUpFormPage').then((m) => ({ default: m.CrmFollowUpFormPage })));
const CrmFollowUpsPage = lazy(() => import('./pages/crm/CrmFollowUpsPage').then((m) => ({ default: m.CrmFollowUpsPage })));
const CrmHomePage = lazy(() => import('./pages/crm/CrmHomePage').then((m) => ({ default: m.CrmHomePage })));
const CrmInvoicesPage = lazy(() => import('./pages/crm/CrmInvoicesPage').then((m) => ({ default: m.CrmInvoicesPage })));
const CrmQuotationsPage = lazy(() => import('./pages/crm/CrmQuotationsPage').then((m) => ({ default: m.CrmQuotationsPage })));
const CrmMorePage = lazy(() => import('./pages/crm/CrmMorePage').then((m) => ({ default: m.CrmMorePage })));
const CrmNoteFormPage = lazy(() => import('./pages/crm/CrmNoteFormPage').then((m) => ({ default: m.CrmNoteFormPage })));
const CrmOnboardingPage = lazy(() => import('./pages/crm/CrmOnboardingPage').then((m) => ({ default: m.CrmOnboardingPage })));
const CrmPaymentFormPage = lazy(() => import('./pages/crm/CrmPaymentFormPage').then((m) => ({ default: m.CrmPaymentFormPage })));
const CrmProductsPage = lazy(() => import('./pages/crm/CrmProductsPage').then((m) => ({ default: m.CrmProductsPage })));
const CrmQuotationFormPage = lazy(() => import('./pages/crm/CrmQuotationFormPage').then((m) => ({ default: m.CrmQuotationFormPage })));
const CrmReportsPage = lazy(() => import('./pages/crm/CrmReportsPage').then((m) => ({ default: m.CrmReportsPage })));
const CrmSaleFormPage = lazy(() => import('./pages/crm/CrmSaleFormPage').then((m) => ({ default: m.CrmSaleFormPage })));
const CrmSalesPage = lazy(() => import('./pages/crm/CrmSalesPage').then((m) => ({ default: m.CrmSalesPage })));
const CrmSearchPage = lazy(() => import('./pages/crm/CrmSearchPage').then((m) => ({ default: m.CrmSearchPage })));
const CrmSettingsPage = lazy(() => import('./pages/crm/CrmSettingsPage').then((m) => ({ default: m.CrmSettingsPage })));
const CrmTeamPage = lazy(() => import('./pages/crm/CrmTeamPage').then((m) => ({ default: m.CrmTeamPage })));
const GuidesPage = lazy(() => import('./pages/GuidesPage').then((m) => ({ default: m.GuidesPage })));
const GuideArticlePage = lazy(() => import('./pages/GuideArticlePage').then((m) => ({ default: m.GuideArticlePage })));
const LegalDocumentPage = lazy(() => import('./pages/LegalDocumentPage').then((m) => ({ default: m.LegalDocumentPage })));
const CounterSaleShell = lazy(() => import('./pages/counter-sale/CounterSaleShell').then((m) => ({ default: m.CounterSaleShell })));
const CounterSaleHomePage = lazy(() => import('./pages/counter-sale/CounterSaleHomePage').then((m) => ({ default: m.CounterSaleHomePage })));
const CounterSaleLoginPage = lazy(() => import('./pages/counter-sale/CounterSaleLoginPage').then((m) => ({ default: m.CounterSaleLoginPage })));
const CounterSaleLinkPage = lazy(() => import('./pages/counter-sale/CounterSaleLinkPage').then((m) => ({ default: m.CounterSaleLinkPage })));
const ImpersonatePage = lazy(() => import('./pages/ImpersonatePage').then((m) => ({ default: m.ImpersonatePage })));

class PageBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-md px-5 py-16">
        <h1 role="alert" className="text-xl font-bold">This page couldn’t load</h1>
        <p className="mt-2 text-sm text-muted">Check your connection and try again.</p>
        <button className="mt-5 min-h-11 rounded-lg bg-brand px-4 text-white" onClick={() => window.location.reload()}>
          Reload page
        </button>
      </main>
    );
  }
}

function GuestOnly({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  if (!ready) return <BootScreen />;
  if (user) return <Navigate to={homePath(user)} replace />;
  return children;
}

/** Merchant `/app` — super admins must use “Open panel” (impersonation), not raw tenant APIs. */
function RequireMerchantApp({ children }: { children: ReactNode }) {
  const { user, ready, impersonation } = useAuth();
  const location = useLocation();
  if (!ready) return <BootScreen />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search + location.hash }} />;
  if (user.isSuperAdmin && !impersonation) {
    return <Navigate to="/admin" replace />;
  }
  return children;
}

function RequireSuperAdmin({ children }: { children: ReactNode }) {
  const { user, ready, impersonation } = useAuth();
  const location = useLocation();
  if (!ready) return <BootScreen />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search + location.hash }} />;
  if (!user.emailVerified) return <Navigate to="/verify-email" replace />;
  if (!user.isSuperAdmin || impersonation) return <Navigate to="/app" replace />;
  return children;
}

function PublicEntry() {
  const { user } = useAuth();
  if (user) return <Navigate to={homePath(user)} replace />;
  return <LandingPage />;
}

function AdminMerchantRedirect() {
  const { userId } = useParams();
  return <Navigate to={userId ? `/admin/merchants/${userId}` : '/admin/merchants'} replace />;
}

function BootScreen() {
  return (
    <div role="status" className="flex min-h-dvh items-center justify-center text-sm text-muted">Loading QuickReview…</div>
  );
}

export default function App() {
  return (
    <>
      <SkipToMain />
      <PageBoundary>
      <Suspense fallback={<BootScreen />}>
      <Routes>
      <Route path="/" element={<PublicEntry />} />
      <Route
        path="/login"
        element={
          <GuestOnly>
            <LoginPage />
          </GuestOnly>
        }
      />
      <Route
        path="/register"
        element={
          <GuestOnly>
            <RegisterPage />
          </GuestOnly>
        }
      />
      <Route path="/guides" element={<GuidesPage />} />
      <Route path="/guides/:slug" element={<GuideArticlePage />} />
      <Route path="/terms" element={<LegalDocumentPage docId="terms" />} />
      <Route path="/privacy-policy" element={<LegalDocumentPage docId="privacy" />} />
      <Route path="/cancellation-policy" element={<LegalDocumentPage docId="cancellation" />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/r/:code" element={<ReviewPage />} />
      <Route path="/q/:code" element={<ClaimQrPage />} />
      <Route path="/c/:slug" element={<ConnectPage />} />
      <Route path="/go/:slug" element={<MenuPage />} />
      <Route path="/menu/:slug" element={<MenuPage />} />
      <Route path="/quick-revisit/:code" element={<PublicQuickRevisitPage />} />
      <Route path="/counter-sale" element={<CounterSaleShell />}>
        <Route index element={<CounterSaleHomePage />} />
        <Route path="login" element={<CounterSaleLoginPage />} />
        <Route path="link" element={<CounterSaleLinkPage />} />
      </Route>
      <Route path="/impersonate" element={<ImpersonatePage />} />
      <Route
        path="/app"
        element={
          <RequireMerchantApp>
            <LocationProvider>
              <AppShell />
            </LocationProvider>
          </RequireMerchantApp>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="more" element={<MorePage />} />
        <Route path="quickreview" element={<QuickReviewPage />} />
        <Route path="quickcommerce" element={<QuickCommerceShell />}>
          <Route index element={<QuickMenuPage />} />
          <Route path="revisit" element={<QuickRevisitPage />} />
          <Route
            path="restaurant/live"
            element={
              <RequireRestaurantSuite>
                <RestaurantLiveTablesPage />
              </RequireRestaurantSuite>
            }
          />
          <Route
            path="restaurant/tables"
            element={
              <RequireRestaurantSuite>
                <RestaurantManageTablesPage />
              </RequireRestaurantSuite>
            }
          />
          <Route path="restaurant/waiter" element={<RestaurantWaiterPage />} />
          <Route
            path="restaurant/settings"
            element={
              <RequireRestaurantSuite>
                <RestaurantSettingsPage />
              </RequireRestaurantSuite>
            }
          />
        </Route>
        <Route path="quickrevisit" element={<Navigate to="/app/quickcommerce/revisit" replace />} />
        <Route path="quickconnect" element={<QuickConnectPage />} />
        <Route path="quickdesign" element={<QuickDesignPage />} />
        <Route path="quickscan" element={<QuickScanPage />} />
        <Route path="qr" element={<QrCodesPage />} />
        <Route path="marketplace" element={<MarketplacePage />} />
        <Route path="subscription" element={<SubscriptionPage />} />
        <Route path="businesses" element={<BusinessesPage />} />
        <Route path="businesses/:businessId" element={<BusinessDetailPage />} />
        <Route path="locations" element={<LocationsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="plugin-store" element={<PluginStorePage />} />
        <Route path="my-plugins" element={<MyPluginsPage />} />
        <Route path="quickcrm" element={<CrmLayout />}>
          <Route path="onboarding" element={<CrmOnboardingPage />} />
          <Route element={<RequireCrmOnboarding />}>
            <Route index element={<CrmHomePage />} />
            <Route path="search" element={<CrmSearchPage />} />
            <Route path="customers" element={<CrmCustomersPage />} />
            <Route path="customers/new" element={<CrmCustomerFormPage />} />
            <Route path="customers/:customerId" element={<CrmCustomerDetailPage />} />
            <Route path="customers/:customerId/edit" element={<CrmCustomerEditPage />} />
            <Route path="quotations" element={<CrmQuotationsPage />} />
            <Route path="follow-ups" element={<CrmFollowUpsPage />} />
            <Route path="follow-ups/new" element={<CrmFollowUpFormPage />} />
            <Route path="sales" element={<CrmSalesPage />} />
            <Route path="sales/new" element={<CrmSaleFormPage />} />
            <Route path="payments/new" element={<CrmPaymentFormPage />} />
            <Route path="quotations/new" element={<CrmQuotationFormPage />} />
            <Route path="notes/new" element={<CrmNoteFormPage />} />
            <Route path="more" element={<CrmMorePage />} />
            <Route path="products" element={<CrmProductsPage />} />
            <Route path="invoices" element={<CrmInvoicesPage />} />
            <Route path="reports" element={<CrmReportsPage />} />
            <Route path="team" element={<CrmTeamPage />} />
            <Route path="settings" element={<CrmSettingsPage />} />
            <Route path="business" element={<CrmBusinessProfilePage />} />
          </Route>
        </Route>
      </Route>
      <Route
        path="/admin"
        element={
          <RequireSuperAdmin>
            <AdminShell />
          </RequireSuperAdmin>
        }
      >
        <Route index element={<AdminHomePage />} />
        <Route path="merchants" element={<AdminUsersPage />} />
        <Route path="merchants/:userId" element={<AdminUserPage />} />
        <Route path="users" element={<Navigate to="/admin/merchants" replace />} />
        <Route path="users/:userId" element={<AdminMerchantRedirect />} />
        <Route path="locations" element={<AdminLocationsPage />} />
        <Route path="payments" element={<AdminSubscriptionsPage />} />
        <Route path="plans" element={<AdminPlansPage />} />
        <Route path="subscriptions" element={<Navigate to="/admin/payments" replace />} />
        <Route path="qr" element={<AdminQrBatchesPage />} />
        <Route path="hardware-orders" element={<AdminHardwareOrdersPage />} />
        <Route path="store-catalogue" element={<AdminStoreCataloguePage />} />
        <Route path="marketplace" element={<Navigate to="/admin/hardware-orders" replace />} />
        <Route path="contact" element={<AdminContactPage />} />
        <Route path="activity" element={<AdminActivityPage />} />
        <Route path="counter-sale" element={<AdminCounterSalePage />} />
        <Route path="plugins" element={<AdminPluginsPage />} />
      </Route>
      <Route path="*" element={<PublicEntry />} />
      </Routes>
      </Suspense>
      </PageBoundary>
    </>
  );
}
