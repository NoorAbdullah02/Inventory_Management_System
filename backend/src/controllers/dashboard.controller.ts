import { db } from "../db/index.js";
import { sales, refunds, products, customers, saleItems } from "../schema/index.js";
import { sql, desc, gte, eq } from "drizzle-orm";
import { asyncHandler } from "../utils/asyncHandler.js";
import type { Request, Response } from "express";

function startOfDay(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
function startOfMonth(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

export const stats = asyncHandler(async (_req: Request, res: Response) => {
  const today = startOfDay();
  const monthStart = startOfMonth();

  const [todayRow] = await db
    .select({ total: sql<string>`coalesce(sum(${sales.totalAmount}), 0)`, count: sql<number>`count(*)::int` })
    .from(sales)
    .where(gte(sales.createdAt, today));

  const [monthRow] = await db
    .select({ total: sql<string>`coalesce(sum(${sales.totalAmount}), 0)`, count: sql<number>`count(*)::int` })
    .from(sales)
    .where(gte(sales.createdAt, monthStart));

  const [allTime] = await db
    .select({ revenue: sql<string>`coalesce(sum(${sales.totalAmount}), 0)` })
    .from(sales);

  const [refundTotals] = await db
    .select({ total: sql<string>`coalesce(sum(${refunds.refundAmount}), 0)`, count: sql<number>`count(*)::int` })
    .from(refunds);

  const [productTotals] = await db
    .select({
      total: sql<number>`count(*)::int`,
      low: sql<number>`count(*) filter (where ${products.quantity} > 0 and ${products.quantity} <= ${products.reorderLevel})::int`,
      out: sql<number>`count(*) filter (where ${products.quantity} <= 0)::int`,
    })
    .from(products);

  const [[customerRow]] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(customers),
  ]);

  const net = Number(allTime?.revenue ?? 0) - Number(refundTotals?.total ?? 0);

  res.json({
    data: {
      todaySales: Number(todayRow?.total ?? 0),
      todayCount: Number(todayRow?.count ?? 0),
      monthlySales: Number(monthRow?.total ?? 0),
      monthlyCount: Number(monthRow?.count ?? 0),
      totalRevenue: Number(allTime?.revenue ?? 0),
      netRevenue: net,
      totalProducts: Number(productTotals?.total ?? 0),
      lowStock: Number(productTotals?.low ?? 0),
      outOfStock: Number(productTotals?.out ?? 0),
      totalCustomers: Number(customerRow?.count ?? 0),
      totalRefunds: Number(refundTotals?.total ?? 0),
      refundCount: Number(refundTotals?.count ?? 0),
    },
  });
});

export const charts = asyncHandler(async (_req: Request, res: Response) => {
  // 1) Daily sales — last 14 days
  const dailySales = await db.execute(sql`
    select to_char(date_trunc('day', ${sales.createdAt}), 'YYYY-MM-DD') as date,
           coalesce(sum(${sales.totalAmount}), 0)::float as sales,
           count(*)::int as orders
    from ${sales}
    where ${sales.createdAt} >= now() - interval '13 days'
    group by 1 order by 1
  `);

  // 2) Monthly revenue — last 6 months
  const monthlyRevenue = await db.execute(sql`
    select to_char(date_trunc('month', ${sales.createdAt}), 'Mon YYYY') as month,
           coalesce(sum(${sales.totalAmount}), 0)::float as revenue
    from ${sales}
    where ${sales.createdAt} >= date_trunc('month', now()) - interval '5 months'
    group by 1 order by min(${sales.createdAt})
  `);

  // 3) Product sales distribution (by units sold, last 30 days)
  const distribution = await db
    .select({
      name: products.name,
      units: sql<number>`coalesce(sum(${saleItems.quantity}), 0)::int`,
    })
    .from(saleItems)
    .leftJoin(products, eq(products.id, saleItems.productId))
    .leftJoin(sales, eq(sales.id, saleItems.saleId))
    .where(gte(sales.createdAt, new Date(Date.now() - 30 * 86400000)))
    .groupBy(products.id, products.name)
    .orderBy(desc(sql`sum(${saleItems.quantity})`))
    .limit(6);

  // 4) Top selling products (revenue)
  const topProducts = await db
    .select({
      name: products.name,
      revenue: sql<string>`coalesce(sum(${saleItems.subtotal}), 0)`,
      units: sql<number>`coalesce(sum(${saleItems.quantity}), 0)::int`,
    })
    .from(saleItems)
    .leftJoin(products, eq(products.id, saleItems.productId))
    .leftJoin(sales, eq(sales.id, saleItems.saleId))
    .where(gte(sales.createdAt, new Date(Date.now() - 30 * 86400000)))
    .groupBy(products.id, products.name)
    .orderBy(desc(sql`sum(${saleItems.subtotal})`))
    .limit(5);

  res.json({
    data: {
      dailySales: (dailySales as unknown[]).map((r) => r as Record<string, unknown>),
      monthlyRevenue: (monthlyRevenue as unknown[]).map((r) => r as Record<string, unknown>),
      distribution: distribution.map((d) => ({ ...d, units: Number(d.units) })),
      topProducts: topProducts.map((p) => ({
        name: p.name,
        revenue: Number(p.revenue),
        units: Number(p.units),
      })),
    },
  });
});

export const widgets = asyncHandler(async (_req: Request, res: Response) => {
  const recentSales = await db
    .select({
      id: sales.id,
      invoiceNumber: sales.invoiceNumber,
      totalAmount: sales.totalAmount,
      paymentMethod: sales.paymentMethod,
      createdAt: sales.createdAt,
      customerName: customers.name,
    })
    .from(sales)
    .leftJoin(customers, eq(customers.id, sales.customerId))
    .orderBy(desc(sales.createdAt))
    .limit(6);

  const recentRefunds = await db
    .select({
      id: refunds.id,
      refundNumber: refunds.refundNumber,
      refundAmount: refunds.refundAmount,
      reason: refunds.reason,
      createdAt: refunds.createdAt,
      invoiceNumber: sales.invoiceNumber,
      customerName: customers.name,
    })
    .from(refunds)
    .leftJoin(sales, eq(sales.id, refunds.saleId))
    .leftJoin(customers, eq(customers.id, refunds.customerId))
    .orderBy(desc(refunds.createdAt))
    .limit(6);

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
    .where(sql`${products.quantity} <= ${products.reorderLevel}`)
    .orderBy(desc(products.updatedAt))
    .limit(6);

  res.json({ data: { recentSales, recentRefunds, lowStock } });
});
