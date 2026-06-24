import { Router } from "express";
import * as auth from "../controllers/auth.controller.js";
import * as categories from "../controllers/categories.controller.js";
import * as products from "../controllers/products.controller.js";
import * as customers from "../controllers/customers.controller.js";
import * as sales from "../controllers/sales.controller.js";
import * as refunds from "../controllers/refunds.controller.js";
import * as inventory from "../controllers/inventory.controller.js";
import * as dashboard from "../controllers/dashboard.controller.js";
import * as reports from "../controllers/reports.controller.js";
import * as settings from "../controllers/settings.controller.js";
import * as pdf from "../controllers/pdf.controller.js";
import { authenticate } from "../middleware/auth.js";
import { upload } from "../middleware/upload.js";

export const router = Router();

// Note: every controller export is already wrapped with asyncHandler,
// so we mount them directly as RequestHandlers here.

// ── Auth (no token required for login) ───────────────────────────────────
router.post("/auth/login", auth.login);
router.get("/auth/me", authenticate, auth.me);
router.post("/auth/change-password", authenticate, auth.changePassword);

// ── Dashboard ────────────────────────────────────────────────────────────
router.get("/dashboard/stats", authenticate, dashboard.stats);
router.get("/dashboard/charts", authenticate, dashboard.charts);
router.get("/dashboard/widgets", authenticate, dashboard.widgets);

// ── Categories ───────────────────────────────────────────────────────────
router.get("/categories", authenticate, categories.list);
router.post("/categories", authenticate, categories.create);
router.put("/categories/:id", authenticate, categories.update);
router.delete("/categories/:id", authenticate, categories.remove);

// ── Products ─────────────────────────────────────────────────────────────
router.get("/products", authenticate, products.list);
router.get("/products/active", authenticate, products.listActive);
router.get("/products/:id", authenticate, products.get);
router.post("/products", authenticate, products.create);
router.put("/products/:id", authenticate, products.update);
router.delete("/products/:id", authenticate, products.remove);

// ── Customers ────────────────────────────────────────────────────────────
router.get("/customers", authenticate, customers.list);
router.get("/customers/:id", authenticate, customers.get);
router.post("/customers", authenticate, customers.create);
router.put("/customers/:id", authenticate, customers.update);
router.delete("/customers/:id", authenticate, customers.remove);

// ── Sales ────────────────────────────────────────────────────────────────
router.get("/sales", authenticate, sales.list);
router.get("/sales/:id", authenticate, sales.detail);
router.post("/sales", authenticate, sales.create);
router.get("/sales/:id/invoice.pdf", authenticate, pdf.invoice);

// ── Refunds ──────────────────────────────────────────────────────────────
router.get("/refunds", authenticate, refunds.list);
router.get("/refunds/:id", authenticate, refunds.detail);
router.post("/refunds", authenticate, refunds.create);
router.get("/refunds/:id/receipt.pdf", authenticate, pdf.refund);

// ── Inventory ────────────────────────────────────────────────────────────
router.get("/inventory/overview", authenticate, inventory.overview);
router.get("/inventory/movements", authenticate, inventory.movements);
router.get("/inventory/products/:id/history", authenticate, inventory.productHistory);

// ── Reports ──────────────────────────────────────────────────────────────
router.get("/reports/summary", authenticate, reports.summary);
router.get("/reports/breakdown", authenticate, reports.breakdown);
router.get("/reports/products", authenticate, reports.productsReport);
router.get("/reports/customers", authenticate, reports.customersReport);
router.get("/reports/financial", authenticate, reports.financial);

// ── Settings ─────────────────────────────────────────────────────────────
router.get("/settings", authenticate, settings.show);
router.put("/settings", authenticate, settings.update);
router.post("/settings/logo", authenticate, upload.single("logo"), settings.uploadLogo);
