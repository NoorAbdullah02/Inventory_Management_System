import { db } from "../db/index.js";
import { customers, sales, refunds, saleItems } from "../schema/index.js";
import { eq, ilike, or, sql, desc, asc } from "drizzle-orm";
import {
  createCustomerSchema,
  updateCustomerSchema,
  paginationSchema,
} from "../validators/index.js";
import { notFound, badRequest } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import type { Request, Response } from "express";

export const list = asyncHandler(async (req: Request, res: Response) => {
  const q = paginationSchema.parse(req.query);
  const like = q.search ? `%${q.search}%` : null;
  const where = like ? or(ilike(customers.name, like), ilike(customers.phone, like))! : undefined;

  const [rows, [{ count }]] = await Promise.all([
    db
      .select({
        id: customers.id,
        name: customers.name,
        phone: customers.phone,
        email: customers.email,
        address: customers.address,
        notes: customers.notes,
        createdAt: customers.createdAt,
        orders: sql<number>`(select count(*) from ${sales} where ${sales.customerId} = ${customers.id})::int`,
        spend: sql<string>`coalesce((select sum(${sales.totalAmount}) from ${sales} where ${sales.customerId} = ${customers.id}), 0)`,
        refunded: sql<string>`coalesce((select sum(${refunds.refundAmount}) from ${refunds} where ${refunds.customerId} = ${customers.id}), 0)`,
      })
      .from(customers)
      .where(where)
      .orderBy(desc(customers.createdAt))
      .limit(q.limit)
      .offset((q.page - 1) * q.limit),
    db.select({ count: sql<number>`count(*)::int` }).from(customers).where(where),
  ]);

  res.json({ data: rows, meta: { page: q.page, limit: q.limit, total: Number(count) } });
});

export const get = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) throw badRequest("Invalid id");

  const [row] = await db.select().from(customers).where(eq(customers.id, id)).limit(1);
  if (!row) throw notFound("Customer not found");

  const [agg] = await db
    .select({
      orders: sql<number>`count(*)::int`,
      spend: sql<string>`coalesce(sum(${sales.totalAmount}), 0)`,
    })
    .from(sales)
    .where(eq(sales.customerId, id));

  const [refAgg] = await db
    .select({ refunded: sql<string>`coalesce(sum(${refunds.refundAmount}), 0)` })
    .from(refunds)
    .where(eq(refunds.customerId, id));

  const history = await db
    .select({
      id: sales.id,
      invoiceNumber: sales.invoiceNumber,
      totalAmount: sales.totalAmount,
      paymentMethod: sales.paymentMethod,
      createdAt: sales.createdAt,
      items: sql<number>`(select count(*) from ${saleItems} where ${saleItems.saleId} = ${sales.id})::int`,
    })
    .from(sales)
    .where(eq(sales.customerId, id))
    .orderBy(desc(sales.createdAt))
    .limit(50);

  res.json({
    data: {
      ...row,
      analytics: {
        orders: Number(agg?.orders ?? 0),
        spend: agg?.spend ?? "0",
        refunded: refAgg?.refunded ?? "0",
      },
      history,
    },
  });
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const input = createCustomerSchema.parse(req.body);
  const [created] = await db
    .insert(customers)
    .values({
      name: input.name,
      phone: input.phone,
      email: input.email ?? null,
      address: input.address ?? null,
      notes: input.notes ?? null,
    })
    .returning();
  res.status(201).json({ data: created });
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) throw badRequest("Invalid id");
  const input = updateCustomerSchema.parse(req.body);

  const [updated] = await db
    .update(customers)
    .set({
      ...(input.name !== undefined && { name: input.name }),
      ...(input.phone !== undefined && { phone: input.phone }),
      ...(input.email !== undefined && { email: input.email }),
      ...(input.address !== undefined && { address: input.address }),
      ...(input.notes !== undefined && { notes: input.notes }),
    })
    .where(eq(customers.id, id))
    .returning();
  if (!updated) throw notFound("Customer not found");
  res.json({ data: updated });
});

export const remove = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) throw badRequest("Invalid id");
  const [deleted] = await db.delete(customers).where(eq(customers.id, id)).returning();
  if (!deleted) throw notFound("Customer not found");
  res.json({ message: "Deleted" });
});
