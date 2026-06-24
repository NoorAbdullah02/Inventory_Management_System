import multer from "multer";
import path from "node:path";
import crypto from "node:crypto";
import { env } from "../config/env.js";

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, env.uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || ".png";
    cb(null, `${crypto.randomBytes(12).toString("hex")}${ext}`);
  },
});

const allowed = ["image/png", "image/jpeg", "image/jpg", "image/webp", "image/svg+xml"];

export const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB
  fileFilter: (_req, file, cb) => {
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new Error("Only PNG, JPG, WEBP or SVG images are allowed"));
  },
});
