import { db } from "../db/index.js";
import {
  sales,
  saleItems,
  products,
  customers,
  inventoryLogs,
  refunds,
  refundItems,
} from "../schema/index.js";
import { eq, ilike, and, gte, lte, sql, desc, or, type SQL } from "drizzle-orm";
import { createSaleSchema } from "../validators/index.js";
import { notFound, badRequest } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { nextInvoiceNumber } from "../utils/codes.js";
import { round2 } from "../utils/money.js";
import type { Request, Response } from "express";

/** Create a sale (POS checkout) — atomic via transaction. */
export const create = asyncHandler(async (req: Request, res: Response) => {
  const input = createSaleSchema.parse(req.body);

  const result = await db.transaction(async (tx) => {
    // Lock + validate products
    const ids = input.items.map((i) => i.productId);
    const rows = await tx
      .select()
      .from(products)
      .where(sql`${products.id} in ${ids}`)
      .for("update");

    const byId = new Map(rows.map((p) => [p.id, p]));
    if (rows.length !== ids.length) throw badRequest("One or more products not found");

    // Stock check + compute line subtotals
    const lines = input.items.map((it) => {
      const p = byId.get(it.productId)!;
      if (Number(p.quantity) < it.quantity)
        throw badRequest(`Insufficient stock for ${p.name} (have ${p.quantity})`);
      const subtotal = round2(it.quantity * Number(it.unitPrice));
      return { product: p, quantity: it.quantity, unitPrice: it.unitPrice, subtotal };
    });

    const subtotal = round2(lines.reduce((s, l) => s + l.subtotal, 0));
    const totalAmount = round2(subtotal - Number(input.discount) + Number(input.tax));

    const invoiceNumber = await nextInvoiceNumberTx(tx);

    const [sale] = await tx
      .insert(sales)
      .values({
        customerId: input.customerId ?? null,
        invoiceNumber,
        subtotal: String(subtotal),
        discount: String(input.discount),
        tax: String(input.tax),
        totalAmount: String(totalAmount),
        paidAmount: String(input.paidAmount ?? totalAmount),
        changeAmount: String(
          Math.max(0, round2((input.paidAmount ?? totalAmount) - totalAmount))
        ),
        paymentMethod: input.paymentMethod,
        notes: input.notes ?? null,
      })
      .returning();

    // Insert items + decrement stock + log
    for (const l of lines) {
      await tx.insert(saleItems).values({
        saleId: sale.id,
        productId: l.product.id,
        name: l.product.name,
        quantity: l.quantity,
        unitPrice: String(l.unitPrice),
        subtotal: String(l.subtotal),
      });
      const newQty = Number(l.product.quantity) - l.quantity;
      await tx
        .update(products)
        .set({ quantity: newQty, updatedAt: new Date() })
        .where(eq(products.id, l.product.id));
      await tx.insert(inventoryLogs).values({
        productId: l.product.id,
        action: "Sold",
        quantity: -l.quantity,
        note: `Sale ${invoiceNumber}`,
      });
    }

    return sale;
  });

  // Return full sale with items
  const fresh = await getById(result.id);
  res.status(201).json({ data: fresh });
});

// Inline invoice-number generation within the transaction (row-locked).
async function nextInvoiceNumberTx(tx: Parameters<Parameters<typeof db.transaction>[0]>[0]) {
  const y = new Date().getFullYear();
  const rows = await tx.execute(
    sql`select max(coalesce(nullif(regexp_replace(invoice_number, 'INV-' || ${y} || '-', '', 'g'), '')::int, 0))::int as max
        from ${sales} where ${sales.invoiceNumber} like ${`INV-${y}-%`} for update`
  );
  const r = (rows as unknown as Array<{ max: number | null }>)[0];
  const next = (Number(r?.max ?? 0) || 0) + 1;
  return `INV-${y}-${String(next).padStart(5, "0")}`;
}

async function getById(id: number) {
  const [sale] = await db
    .select({
      id: sales.id,
      customerId: sales.customerId,
      customerName: customers.name,
      customerPhone: customers.phone,
      invoiceNumber: sales.invoiceNumber,
      subtotal: sales.subtotal,
      discount: sales.discount,
      tax: sales.tax,
      totalAmount: sales.totalAmount,
      paidAmount: sales.paidAmount,
      changeAmount: sales.changeAmount,
      paymentMethod: sales.paymentMethod,
      notes: sales.notes,
      createdAt: sales.createdAt,
    })
    .from(sales)
    .leftJoin(customers, eq(customers.id, sales.customerId))
    .where(eq(sales.id, id))
    .limit(1);

  if (!sale) throw notFound("Sale not found");

  const items = await db.select().from(saleItems).where(eq(saleItems.saleId, id));
  const saleRefunds = await db
    .select({
      id: refunds.id,
      refundNumber: refunds.refundNumber,
      refundAmount: refunds.refundAmount,
      reason: refunds.reason,
      createdAt: refunds.createdAt,
    })
    .from(refunds)
    .where(eq(refunds.saleId, id))
    .orderBy(desc(refunds.createdAt));

  // Per-item already-refunded quantities
  const refundedQty = new Map<number, number>();
  if (saleRefunds.length) {
    const ri = await db
      .select()
      .from(refundItems)
      .where(
        sql`${refundItems.refundId} in ${saleRefunds.map((r) => r.id)}`
      );
    for (const r of ri)
      refundedQty.set(r.productId, (refundedQty.get(r.productId) ?? 0) + r.quantity);
  }

  return {
    ...sale,
    items: items.map((i) => ({
      ...i,
      refundedQty: refundedQty.get(i.productId) ?? 0,
      refundableQty: Math.max(0, i.quantity - (refundedQty.get(i.productId) ?? 0)),
    })),
    refunds: saleRefunds,
    refundedTotal: saleRefunds.reduce((s, r) => s + Number(r.refundAmount), 0),
  };
}

export const detail = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) throw badRequest("Invalid id");
  res.json({ data: await getById(id) });
});

export const list = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page ?? 1);
  const limit = Math.min(200, Number(req.query.limit ?? 20));
  const search = req.query.search as string | undefined;
  const customerId = req.query.customerId ? Number(req.query.customerId) : undefined;
  const from = req.query.from ? new Date(req.query.from as string) : undefined;
  const to = req.query.to ? new Date(req.query.to as string) : undefined;
  const method = req.query.paymentMethod as string | undefined;

  const conditions: SQL[] = [];
  if (search) {
    const like = `%${search}%`;
    conditions.push(or(ilike(sales.invoiceNumber, like), ilike(customers.name, like))!);
  }
  if (customerId) conditions.push(eq(sales.customerId, customerId));
  if (method) conditions.push(eq(sales.paymentMethod, method as (typeof sales.paymentMethod.enumValues)[number]));
  if (from) conditions.push(gte(sales.createdAt, from));
  if (to) {
    const end = new Date(to);
    end.setHours(23, 59, 59, 999);
    conditions.push(lte(sales.createdAt, end));
  }
  const where = conditions.length ? and(...conditions) : undefined;

  const [rows, [{ count }]] = await Promise.all([
    db
      .select({
        id: sales.id,
        invoiceNumber: sales.invoiceNumber,
        customerId: sales.customerId,
        customerName: customers.name,
        totalAmount: sales.totalAmount,
        paymentMethod: sales.paymentMethod,
        createdAt: sales.createdAt,
        items: sql<number>`(select count(*) from ${saleItems} where ${saleItems.saleId} = ${sales.id})::int`,
        refunded: sql<string>`coalesce((select sum(${refunds.refundAmount}) from ${refunds} where ${refunds.saleId} = ${sales.id}), 0)`,
      })
      .from(sales)
      .leftJoin(customers, eq(customers.id, sales.customerId))
      .where(where)
      .orderBy(desc(sales.createdAt))
      .limit(limit)
      .offset((page - 1) * limit),
    db.select({ count: sql<number>`count(*)::int` }).from(sales).leftJoin(customers, eq(customers.id, sales.customerId)).where(where),
  ]);

  res.json({ data: rows, meta: { page, limit, total: Number(count) } });
});
