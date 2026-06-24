import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type {
  Envelope,
  Paginated,
  Product,
  Category,
  Customer,
  Sale,
  Refund,
  Settings,
  InventoryOverview,
  InventoryLog,
  DashboardStats,
  DashboardCharts,
  DashboardWidgets,
  ReportSummary,
  PaymentMethod,
  RefundReason,
} from "@/types";

const q = {
  dashboard: ["dashboard"] as const,
  products: (params?: object) => ["products", params] as const,
  categories: ["categories"] as const,
  customers: (params?: object) => ["customers", params] as const,
  sales: (params?: object) => ["sales", params] as const,
  refunds: (params?: object) => ["refunds", params] as const,
  inventory: ["inventory"] as const,
  settings: ["settings"] as const,
  reports: (key: string, params?: object) => ["reports", key, params] as const,
};

// ── Dashboard ──────────────────────────────────────────────────────────────
export const useDashboardStats = () =>
  useQuery({
    queryKey: q.dashboard,
    queryFn: async () => (await api.get<Envelope<DashboardStats>>("/dashboard/stats")).data,
  });

export const useDashboardCharts = () =>
  useQuery({
    queryKey: ["dashboard", "charts"],
    queryFn: async () => (await api.get<Envelope<DashboardCharts>>("/dashboard/charts")).data,
  });

export const useDashboardWidgets = () =>
  useQuery({
    queryKey: ["dashboard", "widgets"],
    queryFn: async () => (await api.get<Envelope<DashboardWidgets>>("/dashboard/widgets")).data,
  });

// ── Products ───────────────────────────────────────────────────────────────
export interface ProductQuery {
  page?: number;
  limit?: number;
  search?: string;
  categoryId?: number;
  status?: "low" | "out";
}

export const useProducts = (params: ProductQuery = {}) =>
  useQuery({
    queryKey: q.products(params),
    queryFn: async () => api.get<Paginated<Product>>("/products", params),
    placeholderData: (prev) => prev,
  });

export const useActiveProducts = () =>
  useQuery({
    queryKey: ["products", "active"],
    queryFn: async () => (await api.get<Envelope<Product[]>>("/products/active")).data,
    staleTime: 30_000,
  });

export const useProductMutations = () => {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["products"] });
    qc.invalidateQueries({ queryKey: ["inventory"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
  };
  return {
    create: useMutation({
      mutationFn: (body: Partial<Product>) => api.post<Envelope<Product>>("/products", body),
      onSuccess: invalidate,
    }),
    update: useMutation({
      mutationFn: ({ id, body }: { id: number; body: Partial<Product> }) =>
        api.put<Envelope<Product>>(`/products/${id}`, body),
      onSuccess: invalidate,
    }),
    remove: useMutation({
      mutationFn: (id: number) => api.del(`/products/${id}`),
      onSuccess: invalidate,
    }),
  };
};

// ── Categories ─────────────────────────────────────────────────────────────
export const useCategories = () =>
  useQuery({
    queryKey: q.categories,
    queryFn: async () => (await api.get<Envelope<Category[]>>("/categories")).data,
  });

export const useCategoryMutations = () => {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["categories"] });
    qc.invalidateQueries({ queryKey: ["products"] });
  };
  return {
    create: useMutation({
      mutationFn: (body: Partial<Category>) => api.post<Envelope<Category>>("/categories", body),
      onSuccess: invalidate,
    }),
    update: useMutation({
      mutationFn: ({ id, body }: { id: number; body: Partial<Category> }) =>
        api.put<Envelope<Category>>(`/categories/${id}`, body),
      onSuccess: invalidate,
    }),
    remove: useMutation({
      mutationFn: (id: number) => api.del(`/categories/${id}`),
      onSuccess: invalidate,
    }),
  };
};

// ── Customers ──────────────────────────────────────────────────────────────
export interface CustomerQuery {
  page?: number;
  limit?: number;
  search?: string;
}

export const useCustomers = (params: CustomerQuery = {}) =>
  useQuery({
    queryKey: q.customers(params),
    queryFn: async () => api.get<Paginated<Customer>>("/customers", params),
    placeholderData: (prev) => prev,
  });

export const useCustomer = (id: number) =>
  useQuery({
    enabled: !!id,
    queryKey: ["customers", id],
    queryFn: async () => (await api.get<Envelope<Customer & { analytics: any; history: any }>>(`/customers/${id}`)).data,
  });

export const useCustomerMutations = () => {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["customers"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
  };
  return {
    create: useMutation({
      mutationFn: (body: Partial<Customer>) => api.post<Envelope<Customer>>("/customers", body),
      onSuccess: invalidate,
    }),
    update: useMutation({
      mutationFn: ({ id, body }: { id: number; body: Partial<Customer> }) =>
        api.put<Envelope<Customer>>(`/customers/${id}`, body),
      onSuccess: invalidate,
    }),
    remove: useMutation({
      mutationFn: (id: number) => api.del(`/customers/${id}`),
      onSuccess: invalidate,
    }),
  };
};

// ── Sales ──────────────────────────────────────────────────────────────────
export interface SaleQuery {
  page?: number;
  limit?: number;
  search?: string;
  customerId?: number;
  from?: string;
  to?: string;
  paymentMethod?: PaymentMethod;
}

export const useSales = (params: SaleQuery = {}) =>
  useQuery({
    queryKey: q.sales(params),
    queryFn: async () => api.get<Paginated<Sale>>("/sales", params),
    placeholderData: (prev) => prev,
  });

export const useSale = (id: number | string) =>
  useQuery({
    enabled: !!id,
    queryKey: ["sales", id],
    queryFn: async () => (await api.get<Envelope<Sale>>(`/sales/${id}`)).data,
  });

export interface CheckoutItem {
  productId: number;
  quantity: number;
  unitPrice: number;
}

export const useCheckout = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      customerId?: number | null;
      items: CheckoutItem[];
      discount: number;
      tax: number;
      paymentMethod: PaymentMethod;
      paidAmount?: number;
      notes?: string;
    }) => api.post<Envelope<Sale>>("/sales", body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sales"] });
      qc.invalidateQueries({ queryKey: ["products"] });
      qc.invalidateQueries({ queryKey: ["inventory"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["customers"] });
    },
  });
};

// ── Refunds ────────────────────────────────────────────────────────────────
export interface RefundQuery {
  page?: number;
  limit?: number;
  search?: string;
}

export const useRefunds = (params: RefundQuery = {}) =>
  useQuery({
    queryKey: q.refunds(params),
    queryFn: async () => (await api.get<Paginated<Refund>>("/refunds", params)).data,
    placeholderData: (prev) => prev,
  });

export const useRefund = (id: number | string) =>
  useQuery({
    enabled: !!id,
    queryKey: ["refunds", id],
    queryFn: async () => (await api.get<Envelope<Refund>>(`/refunds/${id}`)).data,
  });

export const useCreateRefund = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      saleId: number;
      reason: RefundReason;
      items: { saleItemId: number; productId: number; quantity: number }[];
      notes?: string;
    }) => api.post<Envelope<Refund>>("/refunds", body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["refunds"] });
      qc.invalidateQueries({ queryKey: ["sales"] });
      qc.invalidateQueries({ queryKey: ["products"] });
      qc.invalidateQueries({ queryKey: ["inventory"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
};

// ── Inventory ──────────────────────────────────────────────────────────────
export const useInventoryOverview = () =>
  useQuery({
    queryKey: ["inventory", "overview"],
    queryFn: async () => (await api.get<Envelope<InventoryOverview>>("/inventory/overview")).data,
  });

export const useInventoryMovements = (params: { page?: number; limit?: number; productId?: number; action?: string } = {}) =>
  useQuery({
    queryKey: ["inventory", "movements", params],
    queryFn: async () =>
      (await api.get<Paginated<InventoryLog>>("/inventory/movements", params)).data,
    placeholderData: (prev) => prev,
  });

export const useProductHistory = (id: number) =>
  useQuery({
    enabled: !!id,
    queryKey: ["inventory", "product", id],
    queryFn: async () =>
      (await api.get<Envelope<InventoryLog[]>>(`/inventory/products/${id}/history`)).data,
  });

// ── Settings ───────────────────────────────────────────────────────────────
export const useSettings = () =>
  useQuery({
    queryKey: q.settings,
    queryFn: async () => (await api.get<Envelope<Settings>>("/settings")).data,
  });

export const useUpdateSettings = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Partial<Settings>) => api.put<Envelope<Settings>>("/settings", body),
    onSuccess: (res) => {
      qc.setQueryData(q.settings, res);
      qc.invalidateQueries({ queryKey: q.settings });
    },
  });
};

export const useUploadLogo = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => {
      const fd = new FormData();
      fd.append("logo", file);
      return api.upload<Envelope<{ shopLogo: string }>>("/settings/logo", fd);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: q.settings }),
  });
};

// ── Reports ────────────────────────────────────────────────────────────────
export const useReportSummary = (type: string, date?: string) =>
  useQuery({
    queryKey: q.reports("summary", { type, date }),
    queryFn: async () => (await api.get<Envelope<ReportSummary>>("/reports/summary", { type, date })).data,
  });

export const useReportBreakdown = (type: string, date?: string) =>
  useQuery({
    queryKey: q.reports("breakdown", { type, date }),
    queryFn: async () => (await api.get<Envelope<{ series: any[]; refunds: any[] }>>("/reports/breakdown", { type, date })).data,
  });

export const useProductsReport = (segment: "best" | "worst" = "best") =>
  useQuery({
    queryKey: q.reports("products", { segment }),
    queryFn: async () =>
      (await api.get<Envelope<{ ranked: any[]; low: any[]; out: any[] }>>("/reports/products", { segment })).data,
  });

export const useCustomersReport = () =>
  useQuery({
    queryKey: q.reports("customers"),
    queryFn: async () => (await api.get<Envelope<any[]>>("/reports/customers")).data,
  });

export const useFinancialReport = (type: string, date?: string) =>
  useQuery({
    queryKey: q.reports("financial", { type, date }),
    queryFn: async () => (await api.get<Envelope<any>>("/reports/financial", { type, date })).data,
  });
