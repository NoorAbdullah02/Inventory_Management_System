import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import path from "node:path";
import fs from "node:fs";
import { env } from "./config/env.js";
import { router } from "./routes/index.js";
import { errorHandler } from "./middleware/error.js";

const app = express();

// Ensure uploads dir exists
const uploadsRoot = path.resolve(process.cwd(), env.uploadDir);
fs.mkdirSync(uploadsRoot, { recursive: true });

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(
  cors({
    origin: env.clientUrl.split(",").map((s) => s.trim()),
    credentials: true,
  })
);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan(env.nodeEnv === "production" ? "combined" : "dev"));

// Static uploads (shop logo, etc.)
app.use("/uploads", express.static(uploadsRoot));

// Health
app.get("/api/health", (_req, res) => res.json({ status: "ok", ts: Date.now() }));

// API routes
app.use("/api", router);

// 404
app.use((req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
});

// Errors
app.use(errorHandler);

app.listen(env.port, () => {
  // eslint-disable-next-line no-console
  console.log(`\n  SmartStock POS API → http://localhost:${env.port}`);
  // eslint-disable-next-line no-console
  console.log(`  CORS origins:        ${env.clientUrl}\n`);
});

export default app;
