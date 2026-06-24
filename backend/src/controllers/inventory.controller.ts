import { db } from "../db/index.js";
import { products, inventoryLogs } from "../schema/index.js";
import { eq, sql, desc } from "drizzle-orm";
import { asyncHandler } from "../utils/asyncHandler.js";
import { badRequest } from "../utils/AppError.js";
import type { Request, Response } from "express";

/** Inventory overview + low/out of stock alert lists. */
export const overview = asyncHandler(async (_req: Request, res: Response) => {
  const [totals] = await db
    .select({
      skus: sql<number>`count(*)::int`,
      current: sql<number>`coalesce(sum(${products.quantity}), 0)::int`,
      stockValue: sql<string>`coalesce(sum(${products.quantity} * ${products.purchasePrice}), 0)`,
      low: sql<number>`count(*) filter (where ${products.quantity} > 0 and ${products.quantity} <= ${products.reorderLevel})::int`,
      out: sql<number>`count(*) filter (where ${products.quantity} <= 0)::int`,
    })
    .from(products);

  const lowStock = await db
    .select({
      id: products.id,
      name: products.name,
      code: products.code,
      quantity: products.quantity,
      reorderLevel: products.reorderLevel,
      unit: products.unit,
    })
    .from(products)
    .where(sql`${products.quantity} > 0 and ${products.quantity} <= ${products.reorderLevel}`)
    .orderBy(desc(sql`${products.reorderLevel} - ${products.quantity}`))
    .limit(20);

  const outStock = await db
    .select({
      id: products.id,
      name: products.name,
      code: products.code,
      reorderLevel: products.reorderLevel,
      unit: products.unit,
    })
    .from(products)
    .where(sql`${products.quantity} <= 0`)
    .orderBy(desc(products.updatedAt))
    .limit(20);

  res.json({
    data: {
      skus: Number(totals?.skus ?? 0),
      currentStock: Number(totals?.current ?? 0),
      stockValue: totals?.stockValue ?? "0",
      lowCount: Number(totals?.low ?? 0),
      outCount: Number(totals?.out ?? 0),
      lowStock,
      outStock,
    },
  });
});

/** Stock movement log — newest first, with pagination. */
export const movements = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page ?? 1);
  const limit = Math.min(200, Number(req.query.limit ?? 25));
  const productId = req.query.productId ? Number(req.query.productId) : undefined;
  const action = req.query.action as string | undefined;

  const where = [
    productId ? eq(inventoryLogs.productId, productId) : sql`true`,
    action ? eq(inventoryLogs.action, action as never) : sql`true`,
  ];

  const [rows, [{ count }]] = await Promise.all([
    db
      .select({
        id: inventoryLogs.id,
        productId: inventoryLogs.productId,
        productName: products.name,
        productCode: products.code,
        action: inventoryLogs.action,
        quantity: inventoryLogs.quantity,
        note: inventoryLogs.note,
        createdAt: inventoryLogs.createdAt,
      })
      .from(inventoryLogs)
      .leftJoin(products, eq(products.id, inventoryLogs.productId))
      .where(and_(where[0], where[1]))
      .orderBy(desc(inventoryLogs.createdAt))
      .limit(limit)
      .offset((page - 1) * limit),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(inventoryLogs)
      .leftJoin(products, eq(products.id, inventoryLogs.productId))
      .where(and_(where[0], where[1])),
  ]);

  res.json({ data: rows, meta: { page, limit, total: Number(count) } });
});

// tiny AND helper to keep the where-clause readable
function and_(a: unknown, b: unknown) {
  return sql`${a} and ${b}`;
}

export const productHistory = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) throw badRequest("Invalid id");
  const rows = await db
    .select({
      id: inventoryLogs.id,
      action: inventoryLogs.action,
      quantity: inventoryLogs.quantity,
      note: inventoryLogs.note,
      createdAt: inventoryLogs.createdAt,
    })
    .from(inventoryLogs)
    .where(eq(inventoryLogs.productId, id))
    .orderBy(desc(inventoryLogs.createdAt))
    .limit(100);
  res.json({ data: rows });
});
