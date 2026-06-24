import {
  pgTable,
  serial,
  text,
  timestamp,
  integer,
  numeric,
  varchar,
  index,
  uniqueIndex,
  pgEnum,
} from "drizzle-orm/pg-core";

/**
 * SmartStock POS — database schema (Drizzle ORM / PostgreSQL)
 * Mirrors the table spec exactly.
 */

export const paymentMethodEnum = pgEnum("payment_method", [
  "Cash",
  "Card",
  "bKash",
  "Nagad",
  "Rocket",
]);

export const inventoryActionEnum = pgEnum("inventory_action", [
  "Added",
  "Updated",
  "Sold",
  "Refunded",
]);

export const refundReasonEnum = pgEnum("refund_reason", [
  "Damaged Product",
  "Wrong Product",
  "Customer Changed Mind",
  "Billing Mistake",
  "Other",
]);

// ── users ────────────────────────────────────────────────────────────────
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  password: varchar("password", { length: 255 }).notNull(),
  name: varchar("name", { length: 255 }).default("Shop Keeper"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ── customers ────────────────────────────────────────────────────────────
export const customers = pgTable("customers", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  phone: varchar("phone", { length: 32 }).notNull(),
  email: varchar("email", { length: 255 }),
  address: text("address"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ── categories ───────────────────────────────────────────────────────────
export const categories = pgTable(
  "categories",
  {
    id: serial("id").primaryKey(),
    name: varchar("name", { length: 120 }).notNull(),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    nameIdx: uniqueIndex("categories_name_idx").on(t.name),
  })
);

// ── products ─────────────────────────────────────────────────────────────
export const products = pgTable(
  "products",
  {
    id: serial("id").primaryKey(),
    name: varchar("name", { length: 255 }).notNull(),
    code: varchar("code", { length: 32 }).notNull(),
    categoryId: integer("category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    purchasePrice: numeric("purchase_price", { precision: 12, scale: 2 }).notNull(),
    sellingPrice: numeric("selling_price", { precision: 12, scale: 2 }).notNull(),
    quantity: integer("quantity").notNull().default(0),
    unit: varchar("unit", { length: 32 }).notNull().default("Piece"),
    reorderLevel: integer("reorder_level").notNull().default(5),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    codeIdx: uniqueIndex("products_code_idx").on(t.code),
    nameIdx: index("products_name_idx").on(t.name),
    catIdx: index("products_category_idx").on(t.categoryId),
  })
);

// ── sales ────────────────────────────────────────────────────────────────
export const sales = pgTable(
  "sales",
  {
    id: serial("id").primaryKey(),
    customerId: integer("customer_id").references(() => customers.id, {
      onDelete: "set null",
    }),
    invoiceNumber: varchar("invoice_number", { length: 32 }).notNull().unique(),
    subtotal: numeric("subtotal", { precision: 12, scale: 2 }).notNull(),
    discount: numeric("discount", { precision: 12, scale: 2 }).notNull().default("0"),
    tax: numeric("tax", { precision: 12, scale: 2 }).notNull().default("0"),
    totalAmount: numeric("total_amount", { precision: 12, scale: 2 }).notNull(),
    paidAmount: numeric("paid_amount", { precision: 12, scale: 2 }).notNull().default("0"),
    changeAmount: numeric("change_amount", { precision: 12, scale: 2 }).notNull().default("0"),
    paymentMethod: paymentMethodEnum("payment_method").notNull().default("Cash"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    invIdx: index("sales_invoice_idx").on(t.invoiceNumber),
    custIdx: index("sales_customer_idx").on(t.customerId),
    dateIdx: index("sales_date_idx").on(t.createdAt),
  })
);

// ── sale_items ───────────────────────────────────────────────────────────
export const saleItems = pgTable(
  "sale_items",
  {
    id: serial("id").primaryKey(),
    saleId: integer("sale_id")
      .notNull()
      .references(() => sales.id, { onDelete: "cascade" }),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "restrict" }),
    name: varchar("name", { length: 255 }).notNull(),
    quantity: integer("quantity").notNull(),
    unitPrice: numeric("unit_price", { precision: 12, scale: 2 }).notNull(),
    subtotal: numeric("subtotal", { precision: 12, scale: 2 }).notNull(),
  },
  (t) => ({
    saleIdx: index("sale_items_sale_idx").on(t.saleId),
    prodIdx: index("sale_items_product_idx").on(t.productId),
  })
);

// ── refunds ──────────────────────────────────────────────────────────────
export const refunds = pgTable(
  "refunds",
  {
    id: serial("id").primaryKey(),
    saleId: integer("sale_id")
      .notNull()
      .references(() => sales.id, { onDelete: "restrict" }),
    customerId: integer("customer_id").references(() => customers.id, {
      onDelete: "set null",
    }),
    refundNumber: varchar("refund_number", { length: 32 }).notNull().unique(),
    refundType: varchar("refund_type", { length: 16 }).notNull(), // "Full" | "Partial"
    refundAmount: numeric("refund_amount", { precision: 12, scale: 2 }).notNull(),
    reason: refundReasonEnum("reason").notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    refIdx: index("refunds_number_idx").on(t.refundNumber),
    saleIdx: index("refunds_sale_idx").on(t.saleId),
  })
);

// ── refund_items ─────────────────────────────────────────────────────────
export const refundItems = pgTable(
  "refund_items",
  {
    id: serial("id").primaryKey(),
    refundId: integer("refund_id")
      .notNull()
      .references(() => refunds.id, { onDelete: "cascade" }),
    saleItemId: integer("sale_item_id").references(() => saleItems.id, {
      onDelete: "set null",
    }),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "restrict" }),
    name: varchar("name", { length: 255 }).notNull(),
    quantity: integer("quantity").notNull(),
    unitPrice: numeric("unit_price", { precision: 12, scale: 2 }).notNull(),
    subtotal: numeric("subtotal", { precision: 12, scale: 2 }).notNull(),
  },
  (t) => ({
    refIdx: index("refund_items_refund_idx").on(t.refundId),
    prodIdx: index("refund_items_product_idx").on(t.productId),
  })
);

// ── settings ─────────────────────────────────────────────────────────────
export const settings = pgTable("settings", {
  id: serial("id").primaryKey(),
  shopName: varchar("shop_name", { length: 255 }).notNull().default("SmartStock POS"),
  shopLogo: text("shop_logo"),
  shopAddress: text("shop_address"),
  phone: varchar("phone", { length: 64 }),
  email: varchar("email", { length: 255 }),
  footerText: text("footer_text").default("Thank You For Shopping"),
  currency: varchar("currency", { length: 8 }).notNull().default("৳"),
  currencyCode: varchar("currency_code", { length: 8 }).notNull().default("BDT"),
  taxRate: numeric("tax_rate", { precision: 5, scale: 2 }).notNull().default("0"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ── inventory_logs ───────────────────────────────────────────────────────
export const inventoryLogs = pgTable(
  "inventory_logs",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    action: inventoryActionEnum("action").notNull(),
    quantity: integer("quantity").notNull().default(0),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    prodIdx: index("inventory_logs_product_idx").on(t.productId),
    dateIdx: index("inventory_logs_date_idx").on(t.createdAt),
  })
);

// ── Type exports ─────────────────────────────────────────────────────────
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Customer = typeof customers.$inferSelect;
export type NewCustomer = typeof customers.$inferInsert;
export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;
export type Product = typeof products.$inferSelect;
export type NewProduct = typeof products.$inferInsert;
export type Sale = typeof sales.$inferSelect;
export type NewSale = typeof sales.$inferInsert;
export type SaleItem = typeof saleItems.$inferSelect;
export type Refund = typeof refunds.$inferSelect;
export type RefundItem = typeof refundItems.$inferSelect;
export type Setting = typeof settings.$inferSelect;
export type InventoryLog = typeof inventoryLogs.$inferSelect;
