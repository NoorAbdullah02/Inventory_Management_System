import { z } from "zod";

export const units = [
  "Piece",
  "Box",
  "Kg",
  "Gram",
  "Liter",
  "Packet",
] as const;

export const paymentMethods = ["Cash", "Card", "bKash", "Nagad", "Rocket"] as const;

export const refundReasons = [
  "Damaged Product",
  "Wrong Product",
  "Customer Changed Mind",
  "Billing Mistake",
  "Other",
] as const;

// ── Auth ─────────────────────────────────────────────────────────────────
export const loginSchema = z.object({
  email: z.string().email("Valid email is required"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6, "New password must be at least 6 characters"),
});

// ── Categories ───────────────────────────────────────────────────────────
export const createCategorySchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(500).optional().nullable(),
});

export const updateCategorySchema = createCategorySchema.partial();

// ── Products ─────────────────────────────────────────────────────────────
export const createProductSchema = z.object({
  name: z.string().min(1).max(255),
  categoryId: z.number().int().positive().optional().nullable(),
  purchasePrice: z.coerce.number().min(0),
  sellingPrice: z.coerce.number().min(0),
  quantity: z.coerce.number().int().min(0).default(0),
  unit: z.enum(units).default("Piece"),
  reorderLevel: z.coerce.number().int().min(0).default(5),
  description: z.string().optional().nullable(),
  code: z.string().optional(),
});

export const updateProductSchema = createProductSchema.partial();

// ── Customers ────────────────────────────────────────────────────────────
export const createCustomerSchema = z.object({
  name: z.string().min(1).max(255),
  phone: z.string().min(1).max(32),
  email: z.string().email().optional().nullable(),
  address: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

export const updateCustomerSchema = createCustomerSchema.partial();

// ── Sales (POS checkout) ─────────────────────────────────────────────────
export const saleItemInput = z.object({
  productId: z.number().int().positive(),
  quantity: z.number().int().positive(),
  unitPrice: z.coerce.number().min(0),
});

export const createSaleSchema = z.object({
  customerId: z.number().int().positive().optional().nullable(),
  items: z.array(saleItemInput).min(1, "Cart is empty"),
  discount: z.coerce.number().min(0).default(0),
  tax: z.coerce.number().min(0).default(0),
  paymentMethod: z.enum(paymentMethods).default("Cash"),
  paidAmount: z.coerce.number().min(0).optional(),
  notes: z.string().optional().nullable(),
});

// ── Refunds ──────────────────────────────────────────────────────────────
export const refundItemInput = z.object({
  saleItemId: z.number().int().positive(),
  productId: z.number().int().positive(),
  quantity: z.number().int().positive(),
});

export const createRefundSchema = z.object({
  saleId: z.number().int().positive(),
  reason: z.enum(refundReasons),
  items: z.array(refundItemInput).min(1, "Select at least one item to refund"),
  notes: z.string().optional().nullable(),
});

// ── Settings ─────────────────────────────────────────────────────────────
export const updateSettingsSchema = z.object({
  shopName: z.string().min(1).max(255).optional(),
  shopLogo: z.string().nullable().optional(),
  shopAddress: z.string().nullable().optional(),
  phone: z.string().max(64).nullable().optional(),
  email: z.string().email().nullable().optional(),
  footerText: z.string().nullable().optional(),
  currency: z.string().max(8).optional(),
  currencyCode: z.string().max(8).optional(),
  taxRate: z.coerce.number().min(0).max(100).optional(),
});

// ── Shared list query ────────────────────────────────────────────────────
export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(20),
  search: z.string().optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type CreateSaleInput = z.infer<typeof createSaleSchema>;
export type CreateRefundInput = z.infer<typeof createRefundSchema>;
