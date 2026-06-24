/** Shared domain types — mirror the backend API shapes. */

export type PaymentMethod = "Cash" | "Card" | "bKash" | "Nagad" | "Rocket";
export type RefundReason =
  | "Damaged Product"
  | "Wrong Product"
  | "Customer Changed Mind"
  | "Billing Mistake"
  | "Other";
export type Unit = "Piece" | "Box" | "Kg" | "Gram" | "Liter" | "Packet";
export type InventoryAction = "Added" | "Updated" | "Sold" | "Refunded";

export interface User {
  id: number;
  email: string;
  name: string | null;
}

export interface Category {
  id: number;
  name: string;
  description?: string | null;
  createdAt?: string;
  productCount?: number;
}

export interface Product {
  id: number;
  name: string;
  code: string;
  categoryId: number | null;
  categoryName?: string | null;
  purchasePrice: string | number;
  sellingPrice: string | number;
  quantity: number;
  unit: Unit;
  reorderLevel: number;
  description?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Customer {
  id: number;
  name: string;
  phone: string;
  email?: string | null;
  address?: string | null;
  notes?: string | null;
  createdAt?: string;
  orders?: number;
  spend?: string | number;
  refunded?: string | number;
}

export interface CustomerAnalytics {
  orders: number;
  spend: string | number;
  refunded: string | number;
}

export interface SaleItem {
  id: number;
  saleId?: number;
  productId: number;
  name: string;
  quantity: number;
  unitPrice: string | number;
  subtotal: string | number;
  refundedQty?: number;
  refundableQty?: number;
}

export interface Sale {
  id: number;
  customerId: number | null;
  customerName?: string | null;
  customerPhone?: string | null;
  invoiceNumber: string;
  subtotal: string | number;
  discount: string | number;
  tax: string | number;
  totalAmount: string | number;
  paidAmount: string | number;
  changeAmount: string | number;
  paymentMethod: PaymentMethod;
  notes?: string | null;
  createdAt: string;
  items?: SaleItem[];
  refunds?: SaleRefund[];
  refundedTotal?: number;
  items_count?: number; // list endpoint
  refunded?: string | number; // list endpoint
}

export interface SaleRefund {
  id: number;
  refundNumber: string;
  refundAmount: string | number;
  reason: RefundReason;
  createdAt: string;
}

export interface RefundItem {
  id: number;
  refundId?: number;
  saleItemId?: number | null;
  productId: number;
  name: string;
  quantity: number;
  unitPrice: string | number;
  subtotal: string | number;
}

export interface Refund {
  id: number;
  saleId: number;
  customerId?: number | null;
  customerName?: string | null;
  refundNumber: string;
  refundType: "Full" | "Partial";
  refundAmount: string | number;
  reason: RefundReason;
  notes?: string | null;
  createdAt: string;
  invoiceNumber?: string;
  items?: RefundItem[];
}

export interface Settings {
  id?: number;
  shopName: string;
  shopLogo?: string | null;
  shopAddress?: string | null;
  phone?: string | null;
  email?: string | null;
  footerText?: string | null;
  currency: string;
  currencyCode?: string;
  taxRate?: string | number;
  updatedAt?: string;
}

export interface InventoryLog {
  id: number;
  productId: number;
  productName?: string | null;
  productCode?: string | null;
  action: InventoryAction;
  quantity: number;
  note?: string | null;
  createdAt: string;
}

export interface InventoryOverview {
  skus: number;
  currentStock: number;
  stockValue: string | number;
  lowCount: number;
  outCount: number;
  lowStock: Pick<Product, "id" | "name" | "code" | "quantity" | "reorderLevel" | "unit">[];
  outStock: Pick<Product, "id" | "name" | "code" | "reorderLevel" | "unit">[];
}

export interface DashboardStats {
  todaySales: number;
  todayCount: number;
  monthlySales: number;
  monthlyCount: number;
  totalRevenue: number;
  netRevenue: number;
  totalProducts: number;
  lowStock: number;
  outOfStock: number;
  totalCustomers: number;
  totalRefunds: number;
  refundCount: number;
}

export interface DashboardCharts {
  dailySales: { date: string; sales: number; orders: number }[];
  monthlyRevenue: { month: string; revenue: number }[];
  distribution: { name: string; units: number }[];
  topProducts: { name: string; revenue: number; units: number }[];
}

export interface DashboardWidgets {
  recentSales: (Pick<Sale, "id" | "invoiceNumber" | "totalAmount" | "paymentMethod" | "createdAt"> & {
    customerName?: string | null;
  })[];
  recentRefunds: {
    id: number;
    refundNumber: string;
    refundAmount: string | number;
    reason: RefundReason;
    createdAt: string;
    invoiceNumber?: string;
    customerName?: string | null;
  }[];
  lowStock: Pick<Product, "id" | "name" | "code" | "quantity" | "reorderLevel" | "unit">[];
}

export interface ReportSummary {
  type: string;
  from: string;
  to: string;
  revenue: number;
  cost: number;
  grossProfit: number;
  refunds: number;
  refundCount: number;
  netProfit: number;
  orders: number;
}

export interface Paginated<T> {
  data: T[];
  meta: { page: number; limit: number; total: number };
}

export interface Envelope<T> {
  data: T;
}

export const PAYMENT_METHODS: PaymentMethod[] = ["Cash", "Card", "bKash", "Nagad", "Rocket"];
export const UNITS: Unit[] = ["Piece", "Box", "Kg", "Gram", "Liter", "Packet"];
export const REFUND_REASONS: RefundReason[] = [
  "Damaged Product",
  "Wrong Product",
  "Customer Changed Mind",
  "Billing Mistake",
  "Other",
];
