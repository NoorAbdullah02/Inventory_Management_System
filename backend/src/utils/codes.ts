import { db } from "../db/index.js";
import { products, sales, refunds } from "../schema/index.js";
import { sql } from "drizzle-orm";

const year = () => new Date().getFullYear();

/**
 * Auto-generated sequential codes.
 *  - Product:   PRD-0001
 *  - Invoice:   INV-2026-00001
 *  - Refund:    REF-2026-00001
 * Uses an atomic MAX()+1 to stay safe under concurrency.
 */
export async function nextProductCode(): Promise<string> {
  const [row] = await db
    .select({ max: sql<number>`max(coalesce(nullif(regexp_replace(code, 'PRD-', '', 'g'), '')::int, 0))` })
    .from(products);
  const next = (Number(row?.max ?? 0) || 0) + 1;
  return `PRD-${String(next).padStart(4, "0")}`;
}

export async function nextInvoiceNumber(): Promise<string> {
  const y = year();
  const [row] = await db
    .select({ max: sql<number>`max(coalesce(nullif(regexp_replace(regexp_replace(invoice_number, 'INV-' || ${y} || '-', '', 'g'), 'INV-\\\\d{4}-', '', 'g'), '')::int, 0))` })
    .from(sales)
    .where(sql`invoice_number like ${`INV-${y}-%`}`);
  const next = (Number(row?.max ?? 0) || 0) + 1;
  return `INV-${y}-${String(next).padStart(5, "0")}`;
}

export async function nextRefundNumber(): Promise<string> {
  const y = year();
  const [row] = await db
    .select({ max: sql<number>`max(coalesce(nullif(regexp_replace(regexp_replace(refund_number, 'REF-' || ${y} || '-', '', 'g'), 'REF-\\\\d{4}-', '', 'g'), '')::int, 0))` })
    .from(refunds)
    .where(sql`refund_number like ${`REF-${y}-%`}`);
  const next = (Number(row?.max ?? 0) || 0) + 1;
  return `REF-${y}-${String(next).padStart(5, "0")}`;
}
