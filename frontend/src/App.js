import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import { Loader2 } from 'lucide-react';

import { AuthProvider, useAuth, dashboardPathForRole, hasStoredSession } from '@/context/AuthContext';
import { SocketProvider } from '@/context/SocketContext';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import DashboardLayout from '@/components/DashboardLayout';

import LoginPage from '@/pages/LoginPage';
import ResetPasswordPage from '@/pages/ResetPasswordPage';
import ProfilePage from '@/pages/ProfilePage';

import AdminOverview from '@/pages/admin/AdminOverview';
import WarehousesList from '@/pages/admin/WarehousesList';
import WarehouseDetail from '@/pages/admin/WarehouseDetail';
import PlatformBilling from '@/pages/admin/PlatformBilling';
import AuditLogs from '@/pages/admin/AuditLogs';

import WarehouseOverview from '@/pages/warehouse/WarehouseOverview';
import CustomersPage from '@/pages/warehouse/CustomersPage';
import InventoryPage from '@/pages/warehouse/InventoryPage';
import ProductMasterPage from "@/pages/warehouse/ProductMasterPage";
import CategoryMasterPage from "@/pages/warehouse/CategoryMasterPage";
import CompanyMasterPage from "@/pages/warehouse/CompanyMasterPage";
import ChargeMasterPage from '@/pages/warehouse/ChargeMasterPage';
import { DispatchList, DispatchDetail } from '@/pages/warehouse/DispatchPages';
import { InvoicesList, InvoiceDetail } from '@/pages/warehouse/InvoicePages';
import ReportsPage from "@/pages/warehouse/ReportsPage";
const NON_PORTAL_HOSTS = new Set(['stockanize.com', 'www.stockanize.com']);

function isNonPortalHost() {
  if (typeof window === 'undefined') return false;
  return NON_PORTAL_HOSTS.has(window.location.hostname.toLowerCase());
}

function NonPortalHoldingPage() {
  return (
    <div className="min-h-screen bg-white flex items-center justify-center p-6" data-testid="non-portal-holding-page">
      <div className="text-center space-y-2 max-w-sm">
        <div className="font-display text-lg font-bold text-[#08205c]">Stockanize</div>
        <p className="text-sm text-slate-500">
          Warehouse &amp; Admin access is available only on{' '}
          <a href="https://app.stockanize.com/warehouse/login" className="text-[#1d4ed8] underline font-medium">
            app.stockanize.com
          </a>
          .
        </p>
      </div>
    </div>
  );
}

function RootRedirect() {
  const { user, verifySession } = useAuth();
  const navigate = useNavigate();
  const [checking, setChecking] = useState(() => hasStoredSession());

  useEffect(() => {
    let active = true;
    if (!hasStoredSession()) {
      setChecking(false);
      return () => { active = false; };
    }
    verifySession().then((activeUser) => {
      if (!active) return;
      if (activeUser && (activeUser.role === 'SUPER_ADMIN' || activeUser.role === 'WAREHOUSE_ADMIN')) {
        navigate(dashboardPathForRole(activeUser.role), { replace: true });
        return;
      }
      setChecking(false);
    });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (checking) {
    return (
      <div className="min-h-screen bg-white grid place-items-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#1d4ed8]" />
      </div>
    );
  }

  if (!user) return <Navigate to="/admin/login" replace />;
  return <Navigate to={dashboardPathForRole(user.role)} replace />;
}

export default function App() {
  if (isNonPortalHost()) {
    return <NonPortalHoldingPage />;
  }

  return (
    <AuthProvider>
      <SocketProvider>
        <BrowserRouter>
          <Toaster position="top-right" richColors closeButton />
          <Routes>
            <Route path="/" element={<RootRedirect />} />
            <Route path="/admin/login" element={<LoginPage role="SUPER_ADMIN" />} />
            <Route path="/warehouse/login" element={<LoginPage role="WAREHOUSE_ADMIN" />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            <Route
              path="/admin"
              element={
                <ProtectedRoute roles={['SUPER_ADMIN']} redirect="/admin/login">
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<AdminOverview />} />
              <Route path="warehouses" element={<WarehousesList />} />
              <Route path="warehouses/:id" element={<WarehouseDetail />} />
              <Route path="billing" element={<PlatformBilling />} />
              <Route path="audit-logs" element={<AuditLogs />} />
              <Route path="profile" element={<ProfilePage />} />
            </Route>

            <Route
              path="/warehouse"
              element={
                <ProtectedRoute roles={['WAREHOUSE_ADMIN']} redirect="/warehouse/login">
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<WarehouseOverview />} />
              <Route path="customers" element={<CustomersPage />} />
              <Route path="products" element={<ProductMasterPage />} />
              <Route path="categories" element={<CategoryMasterPage />} />
              <Route path="companies" element={<CompanyMasterPage />} />
              <Route path="charge-masters" element={<ChargeMasterPage />} />
              <Route path="inventory" element={<InventoryPage />} />
              <Route path="dispatch" element={<DispatchList />} />
              <Route path="dispatch/:id" element={<DispatchDetail />} />
              <Route path="invoices" element={<InvoicesList />} />
              <Route path="invoices/:id" element={<InvoiceDetail />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="/warehouse/reports" element={<ReportsPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </SocketProvider>
    </AuthProvider>
  );
}
