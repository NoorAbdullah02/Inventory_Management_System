import { db } from "../db/index.js";
import { categories, products } from "../schema/index.js";
import { eq, sql, ilike, asc } from "drizzle-orm";
import { createCategorySchema, updateCategorySchema } from "../validators/index.js";
import { notFound, conflict, badRequest } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import type { Request, Response } from "express";

export const list = asyncHandler(async (_req: Request, res: Response) => {
  const rows = await db
    .select({
      id: categories.id,
      name: categories.name,
      description: categories.description,
      createdAt: categories.createdAt,
      productCount: sql<number>`(select count(*) from ${products} where ${products.categoryId} = ${categories.id})::int`,
    })
    .from(categories)
    .orderBy(asc(categories.name));
  res.json({ data: rows });
});

export const create = asyncHandler(async (req: Request, res: Response) => {
  const input = createCategorySchema.parse(req.body);
  const exists = await db
    .select({ id: categories.id })
    .from(categories)
    .where(ilike(categories.name, input.name))
    .limit(1);
  if (exists.length) throw conflict("Category already exists");

  const [created] = await db
    .insert(categories)
    .values({ name: input.name, description: input.description ?? null })
    .returning();
  res.status(201).json({ data: created });
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) throw badRequest("Invalid id");
  const input = updateCategorySchema.parse(req.body);

  const [updated] = await db
    .update(categories)
    .set({ ...(input.name && { name: input.name }), ...(input.description !== undefined && { description: input.description ?? null }) })
    .where(eq(categories.id, id))
    .returning();
  if (!updated) throw notFound("Category not found");
  res.json({ data: updated });
});

export const remove = asyncHandler(async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) throw badRequest("Invalid id");

  const [linked] = await db
    .select({ c: sql<number>`count(*)::int` })
    .from(products)
    .where(eq(products.categoryId, id));
  if (Number(linked?.c ?? 0) > 0)
    throw badRequest("Cannot delete a category that still has products. Reassign them first.");

  const [deleted] = await db.delete(categories).where(eq(categories.id, id)).returning();
  if (!deleted) throw notFound("Category not found");
  res.json({ message: "Deleted" });
});
