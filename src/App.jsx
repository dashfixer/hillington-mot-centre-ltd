import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import NavigationTracker from '@/lib/NavigationTracker'
import { pagesConfig } from './pages.config'
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import MechanicPortal from './pages/MechanicPortal';
import RentalPayments from './pages/RentalPayments';
import DriverPerformance from './pages/DriverPerformance';
import GarageBookings from './pages/GarageBookings';
import DriverHeatmapReport from './pages/DriverHeatmapReport';
import DriverActivitySummary from './pages/DriverActivitySummary';
import StripePaymentReport from './pages/StripePaymentReport';
import BankTransferReconciliation from './pages/BankTransferReconciliation';
import DamageReportsAdmin from './pages/DamageReportsAdmin';
import MechanicReportsAdmin from './pages/MechanicReportsAdmin';
import StaffCalendar from './pages/StaffCalendar';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';

const { Pages, Layout, mainPage } = pagesConfig;
const mainPageKey = mainPage ?? Object.keys(Pages)[0];
const MainPage = mainPageKey ? Pages[mainPageKey] : <></>;

const LayoutWrapper = ({ children, currentPageName }) => Layout ?
  <Layout currentPageName={currentPageName}>{children}</Layout>
  : <>{children}</>;

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin, isAuthenticated } = useAuth();

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  // Handle authentication errors
  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      // Redirect to login automatically
      navigateToLogin();
      return null;
    }
  }

  // If not authenticated and no error, redirect to login
  if (!isAuthenticated && !isLoadingAuth && !isLoadingPublicSettings) {
    navigateToLogin();
    return null;
  }

  // Render the main app
  return (
    <Routes>
      <Route path="/" element={
        <LayoutWrapper currentPageName={mainPageKey}>
          <MainPage />
        </LayoutWrapper>
      } />
      {Object.entries(Pages).map(([path, Page]) => (
        <Route
          key={path}
          path={`/${path}`}
          element={
            <LayoutWrapper currentPageName={path}>
              <Page />
            </LayoutWrapper>
          }
        />
      ))}
      <Route path="/MechanicPortal" element={<MechanicPortal />} />
      <Route path="/DamageReportsAdmin" element={<LayoutWrapper currentPageName="DamageReportsAdmin"><DamageReportsAdmin /></LayoutWrapper>} />
      <Route path="/MechanicReportsAdmin" element={<LayoutWrapper currentPageName="MechanicReportsAdmin"><MechanicReportsAdmin /></LayoutWrapper>} />
      <Route path="/StaffCalendar" element={<LayoutWrapper currentPageName="StaffCalendar"><StaffCalendar /></LayoutWrapper>} />
      <Route path="/RentalPayments" element={<LayoutWrapper currentPageName="RentalPayments"><RentalPayments /></LayoutWrapper>} />
      <Route path="/DriverPerformance" element={<LayoutWrapper currentPageName="DriverPerformance"><DriverPerformance /></LayoutWrapper>} />
      <Route path="/GarageBookings" element={<LayoutWrapper currentPageName="GarageBookings"><GarageBookings /></LayoutWrapper>} />
      <Route path="/DriverHeatmapReport" element={<LayoutWrapper currentPageName="DriverHeatmapReport"><DriverHeatmapReport /></LayoutWrapper>} />
      <Route path="/DriverActivitySummary" element={<LayoutWrapper currentPageName="DriverActivitySummary"><DriverActivitySummary /></LayoutWrapper>} />
      <Route path="/StripePaymentReport" element={<LayoutWrapper currentPageName="StripePaymentReport"><StripePaymentReport /></LayoutWrapper>} />
      <Route path="/BankTransferReconciliation" element={<LayoutWrapper currentPageName="BankTransferReconciliation"><BankTransferReconciliation /></LayoutWrapper>} />
      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};


function App() {

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <NavigationTracker />
          <AuthenticatedApp />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App