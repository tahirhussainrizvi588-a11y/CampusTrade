import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ProtectedRoute } from '@/src/components/auth/ProtectedRoute';
import { ErrorBoundary } from '@/src/components/common/ErrorBoundary';
import { AuthProvider } from '@/src/context/AuthContext';
import { NotificationProvider } from '@/src/context/NotificationContext';
import { ToastProvider } from '@/src/context/ToastContext';
import { WishlistProvider } from '@/src/context/WishlistContext';
import { AdminLayout } from '@/src/layouts/AdminLayout';
import { DashboardLayout } from '@/src/layouts/DashboardLayout';
import { MainLayout } from '@/src/layouts/MainLayout';
import {
  buildAuthCallbackRedirectTarget,
  hasSupabaseCallbackParams,
} from '@/src/utils/authRedirect';

const HomePage = lazy(() => import('@/src/pages/HomePage'));
const BrowsePage = lazy(() => import('@/src/pages/BrowsePage'));
const ProductDetailPage = lazy(() => import('@/src/pages/ProductDetailPage'));
const PublicProfilePage = lazy(() => import('@/src/pages/PublicProfilePage'));
const NotFoundPage = lazy(() => import('@/src/pages/NotFoundPage'));

const LoginPage = lazy(() => import('@/src/pages/auth/LoginPage'));
const SignUpPage = lazy(() => import('@/src/pages/auth/SignUpPage'));
const ForgotPasswordPage = lazy(() => import('@/src/pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('@/src/pages/auth/ResetPasswordPage'));
const VerifyEmailPage = lazy(() => import('@/src/pages/auth/VerifyEmailPage'));
const AuthCallbackPage = lazy(() => import('@/src/pages/auth/AuthCallbackPage'));

const DashboardOverviewPage = lazy(() => import('@/src/pages/dashboard/DashboardOverviewPage'));
const MyListingsPage = lazy(() => import('@/src/pages/dashboard/MyListingsPage'));
const ProductFormPage = lazy(() => import('@/src/pages/dashboard/ProductFormPage'));
const WishlistPage = lazy(() => import('@/src/pages/dashboard/WishlistPage'));
const PurchaseRequestsPage = lazy(() => import('@/src/pages/dashboard/PurchaseRequestsPage'));
const MessagesPage = lazy(() => import('@/src/pages/dashboard/MessagesPage'));
const NotificationsPage = lazy(() => import('@/src/pages/dashboard/NotificationsPage'));
const ProfileSettingsPage = lazy(() => import('@/src/pages/dashboard/ProfileSettingsPage'));

const AdminOverviewPage = lazy(() => import('@/src/pages/admin/AdminOverviewPage'));
const AdminUsersPage = lazy(() => import('@/src/pages/admin/AdminUsersPage'));
const AdminListingsPage = lazy(() => import('@/src/pages/admin/AdminListingsPage'));
const AdminReportsPage = lazy(() => import('@/src/pages/admin/AdminReportsPage'));
const AdminUniversitiesPage = lazy(() => import('@/src/pages/admin/AdminUniversitiesPage'));
const AdminCategoriesPage = lazy(() => import('@/src/pages/admin/AdminCategoriesPage'));
const AdminLogsPage = lazy(() => import('@/src/pages/admin/AdminLogsPage'));

function RouteLoader() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-800 border-t-transparent" />
    </div>
  );
}

/**
 * Synchronously intercepts Supabase callback query/hash params arriving on
 * fallback routes (such as / or /reset-password) and redirects cleanly to
 * /auth/callback without mounting intermediate pages or running extra queries.
 */
function AuthCallbackGuard({ children }: { children: React.ReactNode }) {
  const location = useLocation();

  if (
    location.pathname !== '/auth/callback' &&
    hasSupabaseCallbackParams(location.search, location.hash)
  ) {
    return (
      <Navigate
        to={buildAuthCallbackRedirectTarget(location.pathname, location.search, location.hash)}
        replace
      />
    );
  }

  return <>{children}</>;
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <NotificationProvider>
            <WishlistProvider>
              <ErrorBoundary>
                <AuthCallbackGuard>
                  <Suspense fallback={<RouteLoader />}>
                    <Routes>
                      <Route element={<MainLayout />}>
                        <Route path="/" element={<HomePage />} />
                        <Route path="/browse" element={<BrowsePage />} />
                        <Route path="/products/:id" element={<ProductDetailPage />} />
                        <Route path="/profile/:id" element={<PublicProfilePage />} />

                        <Route path="/login" element={<LoginPage />} />
                        <Route path="/signup" element={<SignUpPage />} />
                        <Route path="/register" element={<SignUpPage />} />
                        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                        <Route path="/reset-password" element={<ResetPasswordPage />} />
                        <Route path="/verify-email" element={<VerifyEmailPage />} />
                        <Route path="/auth/callback" element={<AuthCallbackPage />} />

                        {/* Protected Student Dashboard */}
                        <Route
                          path="/dashboard"
                          element={
                            <ProtectedRoute>
                              <DashboardLayout />
                            </ProtectedRoute>
                          }
                        >
                          <Route index element={<DashboardOverviewPage />} />
                          <Route path="listings" element={<MyListingsPage />} />
                          <Route path="listings/new" element={<ProductFormPage />} />
                          <Route path="listings/:id/edit" element={<ProductFormPage />} />
                          <Route path="wishlist" element={<WishlistPage />} />
                          <Route path="requests" element={<PurchaseRequestsPage />} />
                          <Route path="messages" element={<MessagesPage />} />
                          <Route path="notifications" element={<NotificationsPage />} />
                          <Route path="profile" element={<ProfileSettingsPage />} />
                        </Route>

                        {/* Protected Admin Console */}
                        <Route
                          path="/admin"
                          element={
                            <ProtectedRoute requireAdmin>
                              <AdminLayout />
                            </ProtectedRoute>
                          }
                        >
                          <Route index element={<AdminOverviewPage />} />
                          <Route path="users" element={<AdminUsersPage />} />
                          <Route path="listings" element={<AdminListingsPage />} />
                          <Route path="reports" element={<AdminReportsPage />} />
                          <Route path="universities" element={<AdminUniversitiesPage />} />
                          <Route path="categories" element={<AdminCategoriesPage />} />
                          <Route path="logs" element={<AdminLogsPage />} />
                        </Route>

                        <Route path="/home" element={<Navigate to="/" replace />} />
                        <Route path="*" element={<NotFoundPage />} />
                      </Route>
                    </Routes>
                  </Suspense>
                </AuthCallbackGuard>
              </ErrorBoundary>
            </WishlistProvider>
          </NotificationProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
