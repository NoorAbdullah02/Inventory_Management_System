import { db } from "../db/index.js";
import { users } from "../schema/index.js";
import { eq } from "drizzle-orm";
import { comparePassword, hashPassword } from "../utils/password.js";
import { signToken } from "../utils/jwt.js";
import { loginSchema, changePasswordSchema } from "../validators/index.js";
import { badRequest, unauthorized } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import type { Request, Response } from "express";

export const login = asyncHandler(async (req: Request, res: Response) => {
  const input = loginSchema.parse(req.body);

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, input.email.toLowerCase()))
    .limit(1);

  if (!user) throw unauthorized("Invalid email or password");

  const ok = await comparePassword(input.password, user.password);
  if (!ok) throw unauthorized("Invalid email or password");

  const token = signToken({ userId: user.id, email: user.email });

  res.json({
    token,
    user: { id: user.id, email: user.email, name: user.name },
  });
});

export const me = asyncHandler(async (req: Request, res: Response) => {
  const [user] = await db
    .select({ id: users.id, email: users.email, name: users.name })
    .from(users)
    .where(eq(users.id, req.user!.userId))
    .limit(1);
  if (!user) throw unauthorized();
  res.json({ user });
});

export const changePassword = asyncHandler(async (req: Request, res: Response) => {
  const input = changePasswordSchema.parse(req.body);
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, req.user!.userId))
    .limit(1);
  if (!user) throw unauthorized();

  const ok = await comparePassword(input.currentPassword, user.password);
  if (!ok) throw badRequest("Current password is incorrect");

  const hashed = await hashPassword(input.newPassword);
  await db.update(users).set({ password: hashed }).where(eq(users.id, user.id));

  res.json({ message: "Password updated" });
});
