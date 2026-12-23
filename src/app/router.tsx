import { createBrowserRouter } from 'react-router-dom'
import { AdminLayout } from '../layouts/AdminLayout'
import { AuthLayout } from '../layouts/AuthLayout'
import { BuyerLayout } from '../layouts/BuyerLayout'
import { MobileLayout } from '../layouts/MobileLayout'
import { PublicLayout } from '../layouts/PublicLayout'
import { SellerLayout } from '../layouts/SellerLayout'
import { HomePage } from '../pages/HomePage'
import { AdminLeadManagementPage } from '../pages/AdminLeadManagementPage'
import { AdminOperationsDashboardPage } from '../pages/AdminOperationsDashboardPage'
import { BuyerDashboardPage } from '../pages/BuyerDashboardPage'
import { SellerBrokerDashboardPage } from '../pages/SellerBrokerDashboardPage'
import { BrokerSubscriptionPage } from '../pages/BrokerSubscriptionPage'
import { CommissionManagementPage } from '../pages/CommissionManagementPage'
import { FeaturedListingPurchasePage } from '../pages/FeaturedListingPurchasePage'
import { ListingPlansPage } from '../pages/ListingPlansPage'
import { PaymentHistoryPage } from '../pages/PaymentHistoryPage'
import { RevenueAnalyticsPage } from '../pages/RevenueAnalyticsPage'
import { AccountTypeSelectionPage } from '../pages/AccountTypeSelectionPage'
import { EmailVerificationPage } from '../pages/EmailVerificationPage'
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage'
import { LoginPage } from '../pages/LoginPage'
import { RegisterPage } from '../pages/RegisterPage'
import { ResetPasswordPage } from '../pages/ResetPasswordPage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { AddPropertyListingPage } from '../pages/AddPropertyListingPage'
import { MobileAddPropertyListingPage } from '../pages/MobileAddPropertyListingPage'
import { MobilePropertyDetailPage } from '../pages/MobilePropertyDetailPage'
import { MobilePropertySearchResultsPage } from '../pages/MobilePropertySearchResultsPage'
import { PropertyDetailPage } from '../pages/PropertyDetailPage'
import { PropertySearchResultsPage } from '../pages/PropertySearchResultsPage'
import { RequireAuth } from '../components/auth/RequireAuth'

export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/properties', element: <PropertySearchResultsPage /> },
      { path: '/properties/:propertyId', element: <PropertyDetailPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    element: <AuthLayout />,
    children: [
      { path: '/account-type', element: <AccountTypeSelectionPage /> },
      { path: '/register', element: <RegisterPage /> },
      { path: '/login', element: <LoginPage /> },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
      { path: '/verify-email', element: <EmailVerificationPage /> },
    ],
  },
  {
    element: <BuyerLayout />,
    children: [{ path: '/buyer/dashboard', element: <BuyerDashboardPage /> }],
  },
  {
    element: (
      <RequireAuth role="broker">
        <SellerLayout />
      </RequireAuth>
    ),
    children: [
      { path: '/seller/dashboard', element: <SellerBrokerDashboardPage /> },
      { path: '/seller/properties/new', element: <AddPropertyListingPage /> },
      { path: '/seller/billing/plans', element: <ListingPlansPage /> },
      { path: '/seller/billing/subscription', element: <BrokerSubscriptionPage /> },
      { path: '/seller/billing/featured', element: <FeaturedListingPurchasePage /> },
      { path: '/seller/billing/payments', element: <PaymentHistoryPage /> },
    ],
  },
  {
    element: (
      <RequireAuth role="admin">
        <AdminLayout />
      </RequireAuth>
    ),
    children: [
      { path: '/admin', element: <AdminOperationsDashboardPage /> },
      { path: '/admin/leads', element: <AdminLeadManagementPage /> },
      { path: '/admin/revenue', element: <RevenueAnalyticsPage /> },
      { path: '/admin/commissions', element: <CommissionManagementPage /> },
      { path: '/admin/subscriptions', element: <BrokerSubscriptionPage /> },
      { path: '/admin/plans', element: <ListingPlansPage /> },
      { path: '/admin/payments', element: <PaymentHistoryPage /> },
      { path: '/admin/featured', element: <FeaturedListingPurchasePage /> },
    ],
  },
  {
    element: <MobileLayout />,
    children: [
      { path: '/mobile/properties', element: <MobilePropertySearchResultsPage /> },
      { path: '/mobile/properties/:propertyId', element: <MobilePropertyDetailPage /> },
      {
        path: '/mobile/seller/properties/new',
        element: (
          <RequireAuth role="broker">
            <MobileAddPropertyListingPage />
          </RequireAuth>
        ),
      },
    ],
  },
])
