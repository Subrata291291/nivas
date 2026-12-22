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
import { AddPropertyListingPage } from '../pages/AddPropertyListingPage'
import { MobileAddPropertyListingPage } from '../pages/MobileAddPropertyListingPage'
import { MobilePropertyDetailPage } from '../pages/MobilePropertyDetailPage'
import { MobilePropertySearchResultsPage } from '../pages/MobilePropertySearchResultsPage'
import { PropertyDetailPage } from '../pages/PropertyDetailPage'
import { PropertySearchResultsPage } from '../pages/PropertySearchResultsPage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { EmailVerificationPage } from '../pages/EmailVerificationPage'
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage'
import { LoginPage } from '../pages/LoginPage'
import { RegisterPage } from '../pages/RegisterPage'
import { ResetPasswordPage } from '../pages/ResetPasswordPage'

export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      { index: true, element: <HomePage /> },
      {
        path: 'properties',
        element: <PropertySearchResultsPage />,
      },
      {
        path: 'properties/:propertyId',
        element: <PropertyDetailPage />,
      },
    ],
  },
  {
    path: 'auth',
    element: <AuthLayout />,
    children: [
      {
        path: 'account-type',
        element: <AccountTypeSelectionPage />,
      },
      { path: 'register', element: <RegisterPage /> },
      { path: 'verify-email', element: <EmailVerificationPage /> },
      { path: 'login', element: <LoginPage /> },
      { path: 'forgot-password', element: <ForgotPasswordPage /> },
      { path: 'reset-password', element: <ResetPasswordPage /> },
    ],
  },
  {
    path: 'buyer',
    element: <BuyerLayout />,
    children: [
      { path: 'dashboard', element: <BuyerDashboardPage /> },
    ],
  },
  {
    path: 'seller',
    element: <SellerLayout />,
    children: [
      {
        path: 'dashboard',
        element: <SellerBrokerDashboardPage />,
      },
      {
        path: 'properties/new',
        element: <AddPropertyListingPage />,
      },
      {
        path: 'billing',
        children: [
          { path: 'plans', element: <ListingPlansPage /> },
          {
            path: 'subscription',
            element: <BrokerSubscriptionPage />,
          },
          {
            path: 'featured',
            element: <FeaturedListingPurchasePage />,
          },
          {
            path: 'payments',
            element: <PaymentHistoryPage />,
          },
        ],
      },
    ],
  },
  {
    path: 'admin',
    element: <AdminLayout />,
    children: [
      {
        path: 'dashboard',
        element: <AdminOperationsDashboardPage />,
      },
      {
        path: 'leads',
        element: <AdminLeadManagementPage />,
      },
      {
        path: 'commissions',
        element: <CommissionManagementPage />,
      },
      {
        path: 'revenue',
        element: <RevenueAnalyticsPage />,
      },
    ],
  },
  {
    path: 'm/properties',
    element: <MobilePropertySearchResultsPage />,
  },
  {
    path: 'm/properties/:propertyId',
    element: <MobilePropertyDetailPage />,
  },
  {
    path: 'm',
    element: <MobileLayout />,
    children: [
      {
        path: 'seller/properties/new',
        element: <MobileAddPropertyListingPage />,
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
])
