import { db } from "../db/index.js";
import { products, categories, inventoryLogs } from "../schema/index.js";
import { eq, ilike, and, sql, desc, asc, or, type SQL } from "drizzle-orm";
import {
  createProductSchema,
  updateProductSchema,
  paginationSchema,
} from "../validators/index.js";
import { notFound, badRequest } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { nextProductCode } from "../utils/codes.js";
import type { Request, Response } from "express";

export const list = asyncHandler(async (req: Request, res: Response) => {
  const q = paginationSchema.parse(req.query);
  const categoryId = req.query.categoryId ? Number(req.query.categoryId) : undefined;
  const status = (req.query.status as string | undefined)?.toLowerCase();

  const conditions: SQL[] = [];
  if (q.search) {
    const like = `%${q.search}%`;
    conditions.push(or(ilike(products.name, like), ilike(products.code, like))!);
  }
  if (categoryId) conditions.push(eq(products.categoryId, categoryId));
  if (status === "low") conditions.push(sql`${products.quantity} > 0 and ${products.quantity} <= ${products.reorderLevel}`);
  if (status === "out") conditions.push(sql`${products.quantity} <= 0`);

  const where = conditions.length ? and(...conditions) : undefined;

  const [rows, [{ count }]] = await Promise.all([
    db
      .select({
        id: products.id,
        name: products.name,
        code: products.code,
        categoryId: products.categoryId,
        categoryName: categories.name,
        purchasePrice: products.purchasePrice,
        sellingPrice: products.sellingPrice,
        quantity: products.quantity,
        unit: products.unit,
        reorderLevel: products.reorderLevel,
        description: products.description,
        createdAt: products.createdAt,
        updatedAt: products.updatedAt,
      })
      .from(products)
      .leftJoin(categories, eq(categories.id, products.categoryId))
      .where(where)
      .orderBy(asc(products.name))
      .limit(q.limit)
      .offset((q.page - 1) * q.limit),
    db.select({ count: sql<number>`count(*)::int` }).from(products).where(where),
  ]);

  res.json({
    data: rows,
    meta: { page: q.page, limit: q.limit, total: Number(count) },
  });
});

export const get = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) throw badRequest("Invalid id");
  const [row] = await db
    .select()
    .from(products)
    .leftJoin(categories, eq(categories.id, products.categoryId))
    .where(eq(products.id, id))
    .limit(1);
  if (!row) throw notFound("Product not found");
  res.json({ data: row });
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const input = createProductSchema.parse(req.body);
  const code = input.code?.trim() || (await nextProductCode());

  const [created] = await db
    .insert(products)
    .values({
      name: input.name,
      code,
      categoryId: input.categoryId ?? null,
      purchasePrice: String(input.purchasePrice),
      sellingPrice: String(input.sellingPrice),
      quantity: input.quantity,
      unit: input.unit,
      reorderLevel: input.reorderLevel,
      description: input.description ?? null,
    })
    .returning();

  await db.insert(inventoryLogs).values({
    productId: created.id,
    action: "Added",
    quantity: input.quantity,
    note: `Initial stock — ${code}`,
  });

  res.status(201).json({ data: created });
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) throw badRequest("Invalid id");
  const input = updateProductSchema.parse(req.body);

  const [existing] = await db.select().from(products).where(eq(products.id, id)).limit(1);
  if (!existing) throw notFound("Product not found");

  const [updated] = await db
    .update(products)
    .set({
      ...(input.name !== undefined && { name: input.name }),
      ...(input.categoryId !== undefined && { categoryId: input.categoryId ?? null }),
      ...(input.purchasePrice !== undefined && { purchasePrice: String(input.purchasePrice) }),
      ...(input.sellingPrice !== undefined && { sellingPrice: String(input.sellingPrice) }),
      ...(input.quantity !== undefined && { quantity: input.quantity }),
      ...(input.unit !== undefined && { unit: input.unit }),
      ...(input.reorderLevel !== undefined && { reorderLevel: input.reorderLevel }),
      ...(input.description !== undefined && { description: input.description ?? null }),
      updatedAt: new Date(),
    })
    .where(eq(products.id, id))
    .returning();

  if (input.quantity !== undefined && input.quantity !== existing.quantity) {
    const delta = input.quantity - Number(existing.quantity);
    await db.insert(inventoryLogs).values({
      productId: id,
      action: "Updated",
      quantity: delta,
      note: `Stock adjusted (${delta >= 0 ? "+" : ""}${delta})`,
    });
  }

  res.json({ data: updated });
});

export const remove = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) throw badRequest("Invalid id");
  const [deleted] = await db.delete(products).where(eq(products.id, id)).returning();
  if (!deleted) throw notFound("Product not found");
  res.json({ message: "Deleted" });
});

/** Dropdown helper for POS / forms — lightweight list. */
export const listActive = asyncHandler(async (_req: Request, res: Response) => {
  const rows = await db
    .select({
      id: products.id,
      name: products.name,
      code: products.code,
      sellingPrice: products.sellingPrice,
      quantity: products.quantity,
      unit: products.unit,
    })
    .from(products)
    .where(sql`${products.quantity} > 0`)
    .orderBy(asc(products.name));
  res.json({ data: rows });
});
