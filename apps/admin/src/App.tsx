import { useEffect, type ReactNode } from "react";
import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useNavigate,
} from "react-router";
import {
  QueryClient,
  QueryClientProvider,
  useQueryClient,
} from "@tanstack/react-query";
import { AdminLayout } from "./components/AdminLayout";
import { ApiError, registerUnauthorizedHandler } from "./lib/api";
import { isAuthenticated } from "./lib/auth";
import { SessionProvider, useSession, type AccessRule } from "./lib/session";
import { AbandonedCheckoutsPage } from "./pages/AbandonedCheckoutsPage";
import { AcceptInvitePage } from "./pages/AcceptInvitePage";
import { AccountPage } from "./pages/AccountPage";
import { AiStorePage } from "./pages/AiStorePage";
import { AnalyticsPage } from "./pages/AnalyticsPage";
import { BillingPage } from "./pages/BillingPage";
import { CollectionFormPage } from "./pages/CollectionFormPage";
import { CollectionsPage } from "./pages/CollectionsPage";
import { CustomersPage } from "./pages/CustomersPage";
import { DashboardPage } from "./pages/DashboardPage";
import { DiscountFormPage } from "./pages/DiscountFormPage";
import { DiscountsPage } from "./pages/DiscountsPage";
import { DraftOrderFormPage } from "./pages/DraftOrderFormPage";
import { DraftOrdersPage } from "./pages/DraftOrdersPage";
import { ForbiddenPage } from "./pages/ForbiddenPage";
import { ForgotPasswordPage } from "./pages/ForgotPasswordPage";
import { InventoryPage } from "./pages/InventoryPage";
import { LoginPage } from "./pages/LoginPage";
import { MenusPage } from "./pages/MenusPage";
import { OrderDetailPage } from "./pages/OrderDetailPage";
import { OrdersPage } from "./pages/OrdersPage";
import { PageFormPage } from "./pages/PageFormPage";
import { PagesPage } from "./pages/PagesPage";
import { PlatformAuditPage } from "./pages/PlatformAuditPage";
import { PlatformOrgDetailPage } from "./pages/PlatformOrgDetailPage";
import { PlatformOrgsPage } from "./pages/PlatformOrgsPage";
import { PlatformOverviewPage } from "./pages/PlatformOverviewPage";
import { ProductFormPage } from "./pages/ProductFormPage";
import { ProductsPage } from "./pages/ProductsPage";
import { RegisterPage } from "./pages/RegisterPage";
import { ResetPasswordPage } from "./pages/ResetPasswordPage";
import { SettingsPage } from "./pages/SettingsPage";
import { StaffPage } from "./pages/StaffPage";
import { ThemePage } from "./pages/ThemePage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        if (
          error instanceof ApiError &&
          (error.status === 401 || error.status === 403)
        ) {
          return false;
        }
        return failureCount < 1;
      },
    },
  },
});

function UnauthorizedBridge() {
  const navigate = useNavigate();
  const client = useQueryClient();

  useEffect(() => {
    return registerUnauthorizedHandler(() => {
      client.clear();
      navigate("/login", { replace: true });
    });
  }, [client, navigate]);

  return null;
}

function RequireAuth() {
  if (!isAuthenticated()) {
    return <Navigate to="/login" replace />;
  }
  return <Outlet />;
}

function RequireAccess({
  rule,
  children,
}: {
  rule: AccessRule;
  children: ReactNode;
}) {
  const { hasAccess } = useSession();
  if (!hasAccess(rule)) {
    return <ForbiddenPage />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <BrowserRouter>
          <UnauthorizedBridge />
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/accept-invite" element={<AcceptInvitePage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            <Route element={<RequireAuth />}>
              <Route element={<AdminLayout />}>
                <Route index element={<DashboardPage />} />

                <Route
                  path="/orders"
                  element={
                    <RequireAccess rule="orders">
                      <OrdersPage />
                    </RequireAccess>
                  }
                />
                <Route
                  path="/orders/:id"
                  element={
                    <RequireAccess rule="orders">
                      <OrderDetailPage />
                    </RequireAccess>
                  }
                />
                <Route
                  path="/draft-orders"
                  element={
                    <RequireAccess rule="orders">
                      <DraftOrdersPage />
                    </RequireAccess>
                  }
                />
                <Route
                  path="/draft-orders/new"
                  element={
                    <RequireAccess rule="orders">
                      <DraftOrderFormPage />
                    </RequireAccess>
                  }
                />
                <Route
                  path="/draft-orders/:id"
                  element={
                    <RequireAccess rule="orders">
                      <DraftOrderFormPage />
                    </RequireAccess>
                  }
                />
                <Route
                  path="/abandoned-checkouts"
                  element={
                    <RequireAccess rule="orders">
                      <AbandonedCheckoutsPage />
                    </RequireAccess>
                  }
                />
                <Route
                  path="/analytics"
                  element={
                    <RequireAccess rule="orders">
                      <AnalyticsPage />
                    </RequireAccess>
                  }
                />

                <Route
                  path="/products"
                  element={
                    <RequireAccess rule="products">
                      <ProductsPage />
                    </RequireAccess>
                  }
                />
                <Route
                  path="/products/new"
                  element={
                    <RequireAccess rule="products">
                      <ProductFormPage />
                    </RequireAccess>
                  }
                />
                <Route
                  path="/products/:id"
                  element={
                    <RequireAccess rule="products">
                      <ProductFormPage />
                    </RequireAccess>
                  }
                />
                <Route
                  path="/inventory"
                  element={
                    <RequireAccess rule="products">
                      <InventoryPage />
                    </RequireAccess>
                  }
                />
                <Route
                  path="/collections"
                  element={
                    <RequireAccess rule="products">
                      <CollectionsPage />
                    </RequireAccess>
                  }
                />
                <Route
                  path="/collections/new"
                  element={
                    <RequireAccess rule="products">
                      <CollectionFormPage />
                    </RequireAccess>
                  }
                />
                <Route
                  path="/collections/:id"
                  element={
                    <RequireAccess rule="products">
                      <CollectionFormPage />
                    </RequireAccess>
                  }
                />

                <Route
                  path="/discounts"
                  element={
                    <RequireAccess rule="discounts">
                      <DiscountsPage />
                    </RequireAccess>
                  }
                />
                <Route
                  path="/discounts/new"
                  element={
                    <RequireAccess rule="discounts">
                      <DiscountFormPage />
                    </RequireAccess>
                  }
                />
                <Route
                  path="/discounts/:id"
                  element={
                    <RequireAccess rule="discounts">
                      <DiscountFormPage />
                    </RequireAccess>
                  }
                />

                <Route
                  path="/customers"
                  element={
                    <RequireAccess rule="customers">
                      <CustomersPage />
                    </RequireAccess>
                  }
                />

                <Route
                  path="/theme"
                  element={
                    <RequireAccess rule="theme">
                      <ThemePage />
                    </RequireAccess>
                  }
                />
                <Route
                  path="/pages"
                  element={
                    <RequireAccess rule="theme">
                      <PagesPage />
                    </RequireAccess>
                  }
                />
                <Route
                  path="/pages/new"
                  element={
                    <RequireAccess rule="theme">
                      <PageFormPage />
                    </RequireAccess>
                  }
                />
                <Route
                  path="/pages/:id"
                  element={
                    <RequireAccess rule="theme">
                      <PageFormPage />
                    </RequireAccess>
                  }
                />
                <Route
                  path="/menus"
                  element={
                    <RequireAccess rule="theme">
                      <MenusPage />
                    </RequireAccess>
                  }
                />

                <Route
                  path="/settings"
                  element={
                    <RequireAccess rule="settings">
                      <SettingsPage />
                    </RequireAccess>
                  }
                />

                <Route
                  path="/ai"
                  element={
                    <RequireAccess rule="admin">
                      <AiStorePage />
                    </RequireAccess>
                  }
                />
                <Route
                  path="/staff"
                  element={
                    <RequireAccess rule="admin">
                      <StaffPage />
                    </RequireAccess>
                  }
                />
                <Route
                  path="/billing"
                  element={
                    <RequireAccess rule="owner">
                      <BillingPage />
                    </RequireAccess>
                  }
                />
                <Route
                  path="/account"
                  element={
                    <RequireAccess rule="authenticated">
                      <AccountPage />
                    </RequireAccess>
                  }
                />

                <Route
                  path="/platform"
                  element={
                    <RequireAccess rule="platformAdmin">
                      <PlatformOverviewPage />
                    </RequireAccess>
                  }
                />
                <Route
                  path="/platform/orgs"
                  element={
                    <RequireAccess rule="platformAdmin">
                      <PlatformOrgsPage />
                    </RequireAccess>
                  }
                />
                <Route
                  path="/platform/orgs/:id"
                  element={
                    <RequireAccess rule="platformAdmin">
                      <PlatformOrgDetailPage />
                    </RequireAccess>
                  }
                />
                <Route
                  path="/platform/audit"
                  element={
                    <RequireAccess rule="platformAdmin">
                      <PlatformAuditPage />
                    </RequireAccess>
                  }
                />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </SessionProvider>
    </QueryClientProvider>
  );
}
