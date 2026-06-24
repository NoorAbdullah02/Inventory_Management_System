import { useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { RootLayout } from "@/layouts/RootLayout";
import { ProtectedRoute } from "@/layouts/ProtectedRoute";
import { useUIStore } from "@/store/uiStore";
import { useSettings } from "@/hooks/useQueryHooks";
import { setCurrencySymbol } from "@/lib/format";

import LoginPage from "@/pages/LoginPage";
import DashboardPage from "@/pages/DashboardPage";
import ProductsPage from "@/pages/ProductsPage";
import CategoriesPage from "@/pages/CategoriesPage";
import CustomersPage from "@/pages/CustomersPage";
import InventoryPage from "@/pages/InventoryPage";
import PosPage from "@/pages/PosPage";
import SalesPage from "@/pages/SalesPage";
import SaleDetailPage from "@/pages/SaleDetailPage";
import RefundsPage from "@/pages/RefundsPage";
import NewRefundPage from "@/pages/NewRefundPage";
import ReportsPage from "@/pages/ReportsPage";
import SettingsPage from "@/pages/SettingsPage";
import NotFoundPage from "@/pages/NotFoundPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 30_000,
    },
  },
});

function CurrencySync() {
  const { data } = useSettings();
  useEffect(() => {
    if (data?.currency) setCurrencySymbol(data.currency);
  }, [data?.currency]);
  return null;
}

export default function App() {
  const theme = useUIStore((s) => s.theme);

  // Apply theme on first mount (zustand persist rehydration handles later)
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.style.colorScheme = theme;
  }, [theme]);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={200}>
        <ErrorBoundary>
          <CurrencySync />
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              element={
                <ProtectedRoute>
                  <RootLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/" element={<DashboardPage />} />
              <Route path="/products" element={<ProductsPage />} />
              <Route path="/categories" element={<CategoriesPage />} />
              <Route path="/customers" element={<CustomersPage />} />
              <Route path="/inventory" element={<InventoryPage />} />
              <Route path="/pos" element={<PosPage />} />
              <Route path="/sales" element={<SalesPage />} />
              <Route path="/sales/:id" element={<SaleDetailPage />} />
              <Route path="/refunds" element={<RefundsPage />} />
              <Route path="/refunds/new" element={<NewRefundPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
          <Toaster
            position="top-right"
            theme={theme}
            toastOptions={{ style: { borderRadius: "10px" } }}
            richColors
          />
        </ErrorBoundary>
      </TooltipProvider>
    </QueryClientProvider>
  );
}
