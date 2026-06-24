/**
 * Wipe all demo data, but keep the admin user + shop settings.
 * Safe to run repeatedly.
 */
import { db } from "../db/index.js";
import {
  inventoryLogs,
  refundItems,
  refunds,
  saleItems,
  sales,
  products,
  categories,
  customers,
} from "../schema/index.js";
import { sql } from "drizzle-orm";

async function main() {
  console.log("→ Removing SmartStock POS demo data…\n");

  // Order matters for FK safety
  await db.delete(inventoryLogs);
  await db.delete(refundItems);
  await db.delete(refunds);
  await db.delete(saleItems);
  await db.delete(sales);
  await db.delete(products);
  await db.delete(customers);
  await db.delete(categories);

  // Reset serial counters so codes start fresh (PRD-0001, INV-<year>-00001, …)
  await db.execute(sql`select setval(pg_get_serial_sequence('products', 'id'), 1, false)`);
  await db.execute(sql`select setval(pg_get_serial_sequence('categories', 'id'), 1, false)`);
  await db.execute(sql`select setval(pg_get_serial_sequence('customers', 'id'), 1, false)`);
  await db.execute(sql`select setval(pg_get_serial_sequence('sales', 'id'), 1, false)`);
  await db.execute(sql`select setval(pg_get_serial_sequence('sale_items', 'id'), 1, false)`);
  await db.execute(sql`select setval(pg_get_serial_sequence('refunds', 'id'), 1, false)`);
  await db.execute(sql`select setval(pg_get_serial_sequence('refund_items', 'id'), 1, false)`);
  await db.execute(sql`select setval(pg_get_serial_sequence('inventory_logs', 'id'), 1, false)`);

  console.log("  ✓ Deleted products, categories, customers, sales, refunds, inventory logs.");
  console.log("  ✓ Kept admin user + shop settings.\n");
  process.exit(0);
}

main().catch((err) => {
  console.error("seed:clean failed:", err);
  process.exit(1);
});
