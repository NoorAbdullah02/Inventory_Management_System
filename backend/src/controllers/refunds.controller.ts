import { db } from "../db/index.js";
import {
  refunds,
  refundItems,
  sales,
  saleItems,
  products,
  customers,
  inventoryLogs,
} from "../schema/index.js";
import { eq, and, sql, desc } from "drizzle-orm";
import { createRefundSchema } from "../validators/index.js";
import { notFound, badRequest } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { round2 } from "../utils/money.js";
import type { Request, Response } from "express";

async function nextRefundNumberTx(tx: Parameters<Parameters<typeof db.transaction>[0]>[0]) {
  const y = new Date().getFullYear();
  const rows = await tx.execute(
    sql`select max(coalesce(nullif(regexp_replace(refund_number, 'REF-' || ${y} || '-', '', 'g'), '')::int, 0))::int as max
        from ${refunds} where ${refunds.refundNumber} like ${`REF-${y}-%`} for update`
  );
  const r = (rows as unknown as Array<{ max: number | null }>)[0];
  const next = (Number(r?.max ?? 0) || 0) + 1;
  return `REF-${y}-${String(next).padStart(5, "0")}`;
}

export const create = asyncHandler(async (req: Request, res: Response) => {
  const input = createRefundSchema.parse(req.body);

  const result = await db.transaction(async (tx) => {
    const [sale] = await tx
      .select()
      .from(sales)
      .where(eq(sales.id, input.saleId))
      .for("update");
    if (!sale) throw notFound("Sale not found");

    const items = await tx.select().from(saleItems).where(eq(saleItems.saleId, input.saleId));
    const itemById = new Map(items.map((i) => [i.id, i]));

    // Already refunded quantities per sale item
    const prior = await tx
      .select({
        saleItemId: refundItems.saleItemId,
        refunded: sql<number>`coalesce(sum(${refundItems.quantity}), 0)::int`,
      })
      .from(refundItems)
      .where(
        sql`${refundItems.saleItemId} in ${items.map((i) => i.id).length ? items.map((i) => i.id) : [0]}`
      )
      .groupBy(refundItems.saleItemId);
    const refundedSoFar = new Map<number, number>(prior.map((p) => [p.saleItemId!, Number(p.refunded)]));

    const refundNumber = await nextRefundNumberTx(tx);
    const lines: { saleItem: (typeof items)[number]; quantity: number; subtotal: number }[] = [];

    for (const it of input.items) {
      const saleItem = itemById.get(it.saleItemId);
      if (!saleItem) throw badRequest("Refund item does not belong to this sale");
      const already = refundedSoFar.get(it.saleItemId) ?? 0;
      const refundable = saleItem.quantity - already;
      if (it.quantity > refundable)
        throw badRequest(
          `Cannot refund more than purchased. Refundable for "${saleItem.name}": ${refundable}.`
        );
      if (it.quantity <= 0) throw badRequest("Refund quantity must be positive");
      const subtotal = round2(it.quantity * Number(saleItem.unitPrice));
      lines.push({ saleItem, quantity: it.quantity, subtotal });
      refundedSoFar.set(it.saleItemId, already + it.quantity);
    }

    const refundAmount = round2(lines.reduce((s, l) => s + l.subtotal, 0));
    const isFull = lines.every(
      (l) => l.quantity >= (refundedSoFar.get(l.saleItem.id) ?? 0)
    ) && lines.length === items.length
      ? refundAmount >= Number(sale.totalAmount)
      : false;

    const [refund] = await tx
      .insert(refunds)
      .values({
        saleId: sale.id,
        customerId: sale.customerId,
        refundNumber,
        refundType: refundAmount >= Number(sale.totalAmount) ? "Full" : "Partial",
        refundAmount: String(refundAmount),
        reason: input.reason,
        notes: input.notes ?? null,
      })
      .returning();

    // Refund items + restock + log
    for (const l of lines) {
      await tx.insert(refundItems).values({
        refundId: refund.id,
        saleItemId: l.saleItem.id,
        productId: l.saleItem.productId,
        name: l.saleItem.name,
        quantity: l.quantity,
        unitPrice: l.saleItem.unitPrice,
        subtotal: String(l.subtotal),
      });
      const [p] = await tx
        .select()
        .from(products)
        .where(eq(products.id, l.saleItem.productId))
        .for("update");
      if (p) {
        await tx
          .update(products)
          .set({ quantity: Number(p.quantity) + l.quantity, updatedAt: new Date() })
          .where(eq(products.id, p.id));
        await tx.insert(inventoryLogs).values({
          productId: p.id,
          action: "Refunded",
          quantity: l.quantity,
          note: `Refund ${refundNumber}`,
        });
      }
    }

    return refund;
  });

  res.status(201).json({ data: await getDetail(result.id) });
});

async function getDetail(id: number) {
  const [refund] = await db
    .select({
      id: refunds.id,
      saleId: refunds.saleId,
      customerId: refunds.customerId,
      customerName: customers.name,
      refundNumber: refunds.refundNumber,
      refundType: refunds.refundType,
      refundAmount: refunds.refundAmount,
      reason: refunds.reason,
      notes: refunds.notes,
      createdAt: refunds.createdAt,
      invoiceNumber: sales.invoiceNumber,
    })
    .from(refunds)
    .leftJoin(sales, eq(sales.id, refunds.saleId))
    .leftJoin(customers, eq(customers.id, refunds.customerId))
    .where(eq(refunds.id, id))
    .limit(1);
  if (!refund) throw notFound("Refund not found");

  const items = await db.select().from(refundItems).where(eq(refundItems.refundId, id));
  return { ...refund, items };
}

export const detail = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) throw badRequest("Invalid id");
  res.json({ data: await getDetail(id) });
});

export const list = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page ?? 1);
  const limit = Math.min(200, Number(req.query.limit ?? 20));
  const search = req.query.search as string | undefined;

  const where = search
    ? sql`${refunds.refundNumber} ilike ${`%${search}%`} or ${sales.invoiceNumber} ilike ${`%${search}%`}`
    : undefined;

  const [rows, [{ count }]] = await Promise.all([
    db
      .select({
        id: refunds.id,
        refundNumber: refunds.refundNumber,
        refundType: refunds.refundType,
        saleId: refunds.saleId,
        invoiceNumber: sales.invoiceNumber,
        customerId: refunds.customerId,
        customerName: customers.name,
        refundAmount: refunds.refundAmount,
        reason: refunds.reason,
        createdAt: refunds.createdAt,
      })
      .from(refunds)
      .leftJoin(sales, eq(sales.id, refunds.saleId))
      .leftJoin(customers, eq(customers.id, refunds.customerId))
      .where(where)
      .orderBy(desc(refunds.createdAt))
      .limit(limit)
      .offset((page - 1) * limit),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(refunds)
      .leftJoin(sales, eq(sales.id, refunds.saleId))
      .where(where),
  ]);

  res.json({ data: rows, meta: { page, limit, total: Number(count) } });
});
