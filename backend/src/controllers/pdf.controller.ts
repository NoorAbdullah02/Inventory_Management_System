import type { Request, Response } from "express";
import { db } from "../db/index.js";
import {
  sales,
  saleItems,
  refunds,
  refundItems,
  customers,
  settings,
} from "../schema/index.js";
import { eq } from "drizzle-orm";
import { buildInvoice, buildRefund, type ShopInfo } from "../services/pdf.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { notFound, badRequest } from "../utils/AppError.js";

async function getShop(): Promise<ShopInfo> {
  const [s] = await db.select().from(settings).where(eq(settings.id, 1)).limit(1);
  return {
    shopName: s?.shopName ?? "SmartStock POS",
    shopLogo: s?.shopLogo ?? null,
    shopAddress: s?.shopAddress ?? null,
    phone: s?.phone ?? null,
    email: s?.email ?? null,
    footerText: s?.footerText ?? "Thank You For Shopping",
    currency: s?.currency ?? "৳",
  };
}

export const invoice = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) throw badRequest("Invalid id");

  const [sale] = await db
    .select()
    .from(sales)
    .leftJoin(customers, eq(customers.id, sales.customerId))
    .where(eq(sales.id, id))
    .limit(1);
  if (!sale) throw notFound("Sale not found");

  const items = await db.select().from(saleItems).where(eq(saleItems.saleId, id));
  if (!items.length) throw notFound("Sale has no items");

  const shop = await getShop();
  const doc = await buildInvoice({
    shop,
    invoiceNumber: sale.sales.invoiceNumber,
    date: sale.sales.createdAt,
    customerName: sale.customers?.name ?? null,
    customerPhone: sale.customers?.phone ?? null,
    items: items.map((i) => ({
      name: i.name,
      quantity: i.quantity,
      unitPrice: Number(i.unitPrice),
      subtotal: Number(i.subtotal),
    })),
    subtotal: Number(sale.sales.subtotal),
    discount: Number(sale.sales.discount),
    tax: Number(sale.sales.tax),
    total: Number(sale.sales.totalAmount),
    paidAmount: Number(sale.sales.paidAmount),
    changeAmount: Number(sale.sales.changeAmount),
    paymentMethod: sale.sales.paymentMethod,
  });

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `inline; filename="${sale.sales.invoiceNumber}.pdf"`
  );
  doc.pipe(res);
});

export const refund = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) throw badRequest("Invalid id");

  const [ref] = await db
    .select()
    .from(refunds)
    .leftJoin(sales, eq(sales.id, refunds.saleId))
    .leftJoin(customers, eq(customers.id, refunds.customerId))
    .where(eq(refunds.id, id))
    .limit(1);
  if (!ref) throw notFound("Refund not found");

  const items = await db.select().from(refundItems).where(eq(refundItems.refundId, id));
  if (!items.length) throw notFound("Refund has no items");

  const shop = await getShop();
  const doc = await buildRefund({
    shop,
    refundNumber: ref.refunds.refundNumber,
    invoiceNumber: ref.sales?.invoiceNumber ?? "—",
    date: ref.refunds.createdAt,
    customerName: ref.customers?.name ?? null,
    items: items.map((i) => ({
      name: i.name,
      quantity: i.quantity,
      unitPrice: Number(i.unitPrice),
      subtotal: Number(i.subtotal),
    })),
    refundAmount: Number(ref.refunds.refundAmount),
    reason: ref.refunds.reason,
  });

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `inline; filename="${ref.refunds.refundNumber}.pdf"`
  );
  doc.pipe(res);
});
