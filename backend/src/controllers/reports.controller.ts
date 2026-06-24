import { db } from "../db/index.js";
import { sales, saleItems, refunds, products, customers } from "../schema/index.js";
import { sql, desc, asc, gte, lte, eq, and } from "drizzle-orm";
import { asyncHandler } from "../utils/asyncHandler.js";
import { badRequest } from "../utils/AppError.js";
import type { Request, Response } from "express";

function rangeFor(type: string, ref?: Date): { from: Date; to: Date } {
  const now = ref ?? new Date();
  switch (type) {
    case "daily": {
      const from = new Date(now);
      from.setHours(0, 0, 0, 0);
      return { from, to: now };
    }
    case "weekly": {
      const from = new Date(now);
      from.setDate(now.getDate() - 6);
      from.setHours(0, 0, 0, 0);
      return { from, to: now };
    }
    case "monthly": {
      return { from: new Date(now.getFullYear(), now.getMonth(), 1), to: now };
    }
    case "yearly": {
      return { from: new Date(now.getFullYear(), 0, 1), to: now };
    }
    default:
      throw badRequest("type must be daily|weekly|monthly|yearly");
  }
}

/** Period summary: sales, cost/profit, refunds, net. */
export const summary = asyncHandler(async (req: Request, res: Response) => {
  const type = (req.query.type as string) ?? "monthly";
  const { from, to } = rangeFor(type, req.query.date ? new Date(req.query.date as string) : undefined);

  const [salesAgg] = await db
    .select({
      revenue: sql<string>`coalesce(sum(${sales.totalAmount}), 0)`,
      orders: sql<number>`count(*)::int`,
    })
    .from(sales)
    .where(and(gte(sales.createdAt, from), lte(sales.createdAt, to)));

  const [costAgg] = await db
    .select({
      cost: sql<string>`coalesce(sum(${saleItems.quantity} * ${products.purchasePrice}), 0)`,
    })
    .from(saleItems)
    .leftJoin(products, eq(products.id, saleItems.productId))
    .leftJoin(sales, eq(sales.id, saleItems.saleId))
    .where(and(gte(sales.createdAt, from), lte(sales.createdAt, to)));

  const [refundAgg] = await db
    .select({
      total: sql<string>`coalesce(sum(${refunds.refundAmount}), 0)`,
      count: sql<number>`count(*)::int`,
    })
    .from(refunds)
    .where(and(gte(refunds.createdAt, from), lte(refunds.createdAt, to)));

  const revenue = Number(salesAgg?.revenue ?? 0);
  const cost = Number(costAgg?.cost ?? 0);
  const grossProfit = revenue - cost;
  const refundTotal = Number(refundAgg?.total ?? 0);
  const netProfit = grossProfit - refundTotal;

  res.json({
    data: {
      type,
      from: from.toISOString(),
      to: to.toISOString(),
      revenue,
      cost,
      grossProfit,
      refunds: refundTotal,
      refundCount: Number(refundAgg?.count ?? 0),
      netProfit,
      orders: Number(salesAgg?.orders ?? 0),
    },
  });
});

/** Daily breakdown series for the selected period. */
export const breakdown = asyncHandler(async (req: Request, res: Response) => {
  const type = (req.query.type as string) ?? "monthly";
  const { from, to } = rangeFor(type, req.query.date ? new Date(req.query.date as string) : undefined);

  const rows = await db.execute(sql`
    select to_char(date_trunc('day', ${sales.createdAt}), 'YYYY-MM-DD') as date,
           coalesce(sum(${sales.totalAmount}), 0)::float as sales,
           count(*)::int as orders
    from ${sales}
    where ${sales.createdAt} between ${from} and ${to}
    group by 1 order by 1
  `);

  const refundRows = await db.execute(sql`
    select to_char(date_trunc('day', ${refunds.createdAt}), 'YYYY-MM-DD') as date,
           coalesce(sum(${refunds.refundAmount}), 0)::float as refunds
    from ${refunds}
    where ${refunds.createdAt} between ${from} and ${to}
    group by 1 order by 1
  `);

  res.json({
    data: {
      series: (rows as unknown[]).map((r) => r as Record<string, unknown>),
      refunds: (refundRows as unknown[]).map((r) => r as Record<string, unknown>),
    },
  });
});

/** Product reports: best, worst, low, out. */
export const productsReport = asyncHandler(async (req: Request, res: Response) => {
  const segment = (req.query.segment as string) ?? "best";

  const ranked = await db
    .select({
      id: products.id,
      name: products.name,
      code: products.code,
      units: sql<number>`coalesce(sum(${saleItems.quantity}), 0)::int`,
      revenue: sql<string>`coalesce(sum(${saleItems.subtotal}), 0)`,
    })
    .from(products)
    .leftJoin(saleItems, eq(saleItems.productId, products.id))
    .groupBy(products.id, products.name, products.code)
    .having(sql`coalesce(sum(${saleItems.quantity}),0) > 0`)
    .orderBy(
      segment === "worst" ? asc(sql`sum(${saleItems.quantity})`) : desc(sql`sum(${saleItems.quantity})`)
    )
    .limit(15);

  const low = await db
    .select({ id: products.id, name: products.name, code: products.code, quantity: products.quantity, reorderLevel: products.reorderLevel, unit: products.unit })
    .from(products)
    .where(and(sql`${products.quantity} > 0`, lte(products.quantity, products.reorderLevel)))
    .orderBy(desc(sql`${products.reorderLevel} - ${products.quantity}`))
    .limit(15);

  const out = await db
    .select({ id: products.id, name: products.name, code: products.code, reorderLevel: products.reorderLevel, unit: products.unit })
    .from(products)
    .where(lte(products.quantity, 0))
    .orderBy(desc(products.updatedAt))
    .limit(15);

  res.json({
    data: {
      ranked: ranked.map((r) => ({ ...r, units: Number(r.units), revenue: Number(r.revenue) })),
      low,
      out,
    },
  });
});

/** Customer reports: top customers + spending. */
export const customersReport = asyncHandler(async (_req: Request, res: Response) => {
  const top = await db
    .select({
      id: customers.id,
      name: customers.name,
      phone: customers.phone,
      orders: sql<number>`count(${sales.id})::int`,
      spend: sql<string>`coalesce(sum(${sales.totalAmount}), 0)`,
      refunded: sql<string>`coalesce(sum((select coalesce(sum(${refunds.refundAmount}),0) from ${refunds} where ${refunds.customerId} = ${customers.id})),0)`,
    })
    .from(customers)
    .leftJoin(sales, eq(sales.customerId, customers.id))
    .groupBy(customers.id, customers.name, customers.phone)
    .having(sql`count(${sales.id}) > 0`)
    .orderBy(desc(sql`sum(${sales.totalAmount})`))
    .limit(15);

  res.json({
    data: top.map((t) => ({
      ...t,
      orders: Number(t.orders),
      spend: Number(t.spend),
      refunded: Number(t.refunded),
    })),
  });
});

/** Financial report: revenue, cost/expenses, net profit for the period. */
export const financial = asyncHandler(async (req: Request, res: Response) => {
  const type = (req.query.type as string) ?? "monthly";
  const { from, to } = rangeFor(type, req.query.date ? new Date(req.query.date as string) : undefined);

  const [salesAgg] = await db
    .select({ revenue: sql<string>`coalesce(sum(${sales.totalAmount}),0)`, orders: sql<number>`count(*)::int` })
    .from(sales)
    .where(and(gte(sales.createdAt, from), lte(sales.createdAt, to)));

  const [costAgg] = await db
    .select({ cost: sql<string>`coalesce(sum(${saleItems.quantity} * ${products.purchasePrice}),0)` })
    .from(saleItems)
    .leftJoin(products, eq(products.id, saleItems.productId))
    .leftJoin(sales, eq(sales.id, saleItems.saleId))
    .where(and(gte(sales.createdAt, from), lte(sales.createdAt, to)));

  const [refundAgg] = await db
    .select({ total: sql<string>`coalesce(sum(${refunds.refundAmount}),0)`, count: sql<number>`count(*)::int` })
    .from(refunds)
    .where(and(gte(refunds.createdAt, from), lte(refunds.createdAt, to)));

  const revenue = Number(salesAgg?.revenue ?? 0);
  const cost = Number(costAgg?.cost ?? 0);
  const refundsTotal = Number(refundAgg?.total ?? 0);
  const net = revenue - cost - refundsTotal;

  res.json({
    data: {
      from: from.toISOString(),
      to: to.toISOString(),
      revenue,
      expenses: cost,
      refunds: refundsTotal,
      refundCount: Number(refundAgg?.count ?? 0),
      netProfit: net,
      orders: Number(salesAgg?.orders ?? 0),
    },
  });
});
