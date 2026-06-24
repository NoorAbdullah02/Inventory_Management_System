import type { RequestHandler } from "express";
import { verifyToken } from "../utils/jwt.js";
import { unauthorized } from "../utils/AppError.js";

/** Require a valid Bearer token; sets req.user. */
export const authenticate: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return next(unauthorized("Missing or malformed Authorization header"));
  }
  const token = header.slice(7).trim();
  try {
    req.user = verifyToken(token);
    next();
  } catch {
    next(unauthorized("Invalid or expired token"));
  }
};
