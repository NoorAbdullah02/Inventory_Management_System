import { db } from "../db/index.js";
import { settings } from "../schema/index.js";
import { eq } from "drizzle-orm";
import { updateSettingsSchema } from "../validators/index.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import type { Request, Response } from "express";

/** There's a single settings row (id = 1). Upsert on first access. */
async function getRow() {
  const [existing] = await db.select().from(settings).where(eq(settings.id, 1)).limit(1);
  if (existing) return existing;
  const [created] = await db.insert(settings).values({ id: 1 }).returning();
  return created;
}

export const show = asyncHandler(async (_req: Request, res: Response) => {
  res.json({ data: await getRow() });
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  const input = updateSettingsSchema.parse(req.body);
  const current = await getRow();

  const [updated] = await db
    .update(settings)
    .set({
      ...(input.shopName !== undefined && { shopName: input.shopName }),
      ...(input.shopLogo !== undefined && { shopLogo: input.shopLogo }),
      ...(input.shopAddress !== undefined && { shopAddress: input.shopAddress }),
      ...(input.phone !== undefined && { phone: input.phone }),
      ...(input.email !== undefined && { email: input.email }),
      ...(input.footerText !== undefined && { footerText: input.footerText }),
      ...(input.currency !== undefined && { currency: input.currency }),
      ...(input.currencyCode !== undefined && { currencyCode: input.currencyCode }),
      ...(input.taxRate !== undefined && { taxRate: String(input.taxRate) }),
      updatedAt: new Date(),
    })
    .where(eq(settings.id, current.id))
    .returning();

  res.json({ data: updated });
});

export const uploadLogo = asyncHandler(async (req: Request, res: Response) => {
  if (!req.file) {
    return res.status(400).json({ error: "No file uploaded" });
  }
  const url = `/uploads/${req.file.filename}`;
  const current = await getRow();
  await db.update(settings).set({ shopLogo: url, updatedAt: new Date() }).where(eq(settings.id, current.id));
  res.json({ data: { shopLogo: url } });
});
