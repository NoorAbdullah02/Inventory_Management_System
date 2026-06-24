import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { AppError } from "../utils/AppError.js";
import { env } from "../config/env.js";

/** Centralised error handler. Normalises Zod/App/native errors into JSON. */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  // Zod validation
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: "Validation failed",
      details: err.flatten(),
    });
  }

  // Known app errors
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: err.message,
      details: err.details,
    });
  }

  // Multer
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  if ((err as any)?.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({ error: "File too large (max 2MB)." });
  }

  // Fallback
  // eslint-disable-next-line no-console
  console.error("[error]", err);
  return res.status(500).json({
    error: env.nodeEnv === "production" ? "Internal server error" : err.message,
  });
};
