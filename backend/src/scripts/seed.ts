/**
 * Demo seed for SmartStock POS.
 * Idempotent: safe to run multiple times.
 *   - Ensures a default admin + settings row
 *   - Adds demo categories, products, customers, ~60 sales, a few refunds
 *
 *   After verifying the app, remove demo data with:  npm run seed:clean
 */
import { db } from "../db/index.js";
import {
  users,
  categories,
  products,
  customers,
  sales,
  saleItems,
  refunds,
  refundItems,
  settings,
  inventoryLogs,
} from "../schema/index.js";
import { eq, sql } from "drizzle-orm";
import { hashPassword } from "../utils/password.js";

const ADMIN_EMAIL = "admin@smartstock.local";
const ADMIN_PASSWORD = "password123";

async function alreadySeeded(): Promise<boolean> {
  const [row] = await db.select({ c: sql<number>`count(*)::int` }).from(products);
  return Number(row?.c ?? 0) > 0;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

async function main() {
  console.log("→ Seeding SmartStock POS demo data…\n");

  // 1) Admin user
  const [existing] = await db.select().from(users).where(eq(users.email, ADMIN_EMAIL)).limit(1);
  if (!existing) {
    const hash = await hashPassword(ADMIN_PASSWORD);
    await db.insert(users).values({ email: ADMIN_EMAIL, password: hash, name: "Shop Keeper" });
    console.log(`  ✓ Created admin → ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);
  } else {
    console.log(`  • Admin already exists → ${ADMIN_EMAIL}`);
  }

  // 2) Settings
  await db
    .insert(settings)
    .values({
      id: 1,
      shopName: "Smart Mart",
      shopAddress: "123 Main Road, Dhaka 1000",
      phone: "+880 1700-000000",
      email: "hello@smartmart.shop",
      footerText: "Thank You For Shopping at Smart Mart",
      currency: "৳",
      currencyCode: "BDT",
      taxRate: "0",
    })
    .onConflictDoNothing();

  if (await alreadySeeded()) {
    console.log("\n  ✓ Demo products already present — nothing to seed.");
    console.log("  Run `npm run seed:clean` first to reset demo data.\n");
    process.exit(0);
  }

  // 3) Categories
  const catNames = ["Grocery", "Electronics", "Stationery", "Drinks", "Personal Care"];
  const catRows = await db
    .insert(categories)
    .values(catNames.map((name) => ({ name })))
    .returning();
  const catId = (name: string) => catRows.find((c) => c.name === name)!.id;

  // 4) Products
  type Seed = {
    name: string;
    cat: string;
    unit: string;
    buy: number;
    sell: number;
    qty: number;
    reorder: number;
  };
  const seedProducts: Seed[] = [
    { name: "Coca Cola 1.5L", cat: "Drinks", unit: "Piece", buy: 60, sell: 80, qty: 40, reorder: 12 },
    { name: "Sprite 1.5L", cat: "Drinks", unit: "Piece", buy: 60, sell: 80, qty: 8, reorder: 12 },
    { name: "Mineral Water 1L", cat: "Drinks", unit: "Piece", buy: 15, sell: 25, qty: 120, reorder: 24 },
    { name: "Mango Juice 1L", cat: "Drinks", unit: "Packet", buy: 110, sell: 150, qty: 0, reorder: 10 },
    { name: "ACI Salt 1Kg", cat: "Grocery", unit: "Kg", buy: 42, sell: 55, qty: 30, reorder: 10 },
    { name: "Sugar 1Kg", cat: "Grocery", unit: "Kg", buy: 95, sell: 120, qty: 50, reorder: 15 },
    { name: "Sunflower Oil 5L", cat: "Grocery", unit: "Liter", buy: 720, sell: 850, qty: 14, reorder: 6 },
    { name: "Basmati Rice 10Kg", cat: "Grocery", unit: "Kg", buy: 1200, sell: 1450, qty: 20, reorder: 5 },
    { name: "Tea Leaves 400g", cat: "Grocery", unit: "Gram", buy: 220, sell: 290, qty: 4, reorder: 8 },
    { name: "AA Battery 4-pack", cat: "Electronics", unit: "Packet", buy: 180, sell: 260, qty: 35, reorder: 10 },
    { name: "USB-C Cable 1m", cat: "Electronics", unit: "Piece", buy: 90, sell: 180, qty: 60, reorder: 15 },
    { name: "LED Bulb 12W", cat: "Electronics", unit: "Piece", buy: 110, sell: 190, qty: 22, reorder: 8 },
    { name: "Wireless Mouse", cat: "Electronics", unit: "Piece", buy: 450, sell: 750, qty: 9, reorder: 5 },
    { name: "Earphones Wired", cat: "Electronics", unit: "Piece", buy: 220, sell: 390, qty: 0, reorder: 8 },
    { name: "Ballpoint Pen Blue", cat: "Stationery", unit: "Box", buy: 60, sell: 110, qty: 25, reorder: 8 },
    { name: "A4 Paper Ream", cat: "Stationery", unit: "Piece", buy: 380, sell: 480, qty: 18, reorder: 6 },
    { name: "Notebook 200pg", cat: "Stationery", unit: "Piece", buy: 90, sell: 150, qty: 6, reorder: 10 },
    { name: "Pencil HB (12)", cat: "Stationery", unit: "Box", buy: 70, sell: 120, qty: 16, reorder: 6 },
    { name: "Hand Sanitizer 250ml", cat: "Personal Care", unit: "Piece", buy: 95, sell: 160, qty: 28, reorder: 10 },
    { name: "Shampoo 400ml", cat: "Personal Care", unit: "Piece", buy: 280, sell: 420, qty: 12, reorder: 6 },
    { name: "Toothpaste 100g", cat: "Personal Care", unit: "Piece", buy: 90, sell: 145, qty: 3, reorder: 8 },
    { name: "Soap Bar 125g", cat: "Personal Care", unit: "Piece", buy: 40, sell: 65, qty: 50, reorder: 12 },
  ];

  const productRows = await db
    .insert(products)
    .values(
      seedProducts.map((p, i) => ({
        name: p.name,
        code: `PRD-${String(i + 1).padStart(4, "0")}`,
        categoryId: catId(p.cat),
        purchasePrice: String(p.buy),
        sellingPrice: String(p.sell),
        quantity: p.qty,
        unit: p.unit,
        reorderLevel: p.reorder,
      }))
    )
    .returning();
  console.log(`  ✓ Inserted ${productRows.length} products`);

  // initial inventory logs (Added)
  await db.insert(inventoryLogs).values(
    productRows.map((p) => ({
      productId: p.id,
      action: "Added" as const,
      quantity: p.quantity,
      note: `Initial stock — ${p.code}`,
    }))
  );

  // 5) Customers
  const customerSeed = [
    ["Rahim Uddin", "01711-223344"],
    ["Karima Akter", "01822-556677"],
    ["Sadia Islam", "01933-889900"],
    ["Tanvir Hasan", "01644-112233"],
    ["Nusrat Jahan", "01555-445566"],
    ["Imran Hossain", "01766-778899"],
    ["Mahmuda Begum", "01877-990011"],
    ["Fahim Reza", "01988-223344"],
    ["Ayesha Siddiqua", "01699-556677"],
    ["Rakibul Islam", "01500-778899"],
  ];
  const customerRows = await db
    .insert(customers)
    .values(customerSeed.map(([name, phone]) => ({ name, phone })))
    .returning();
  console.log(`  ✓ Inserted ${customerRows.length} customers`);

  // 6) Sales — spread across the last ~45 days
  const methods = ["Cash", "Card", "bKash", "Nagad", "Rocket"] as const;
  const SALE_COUNT = 80;
  let invoiceCounter = 1;
  const now = new Date();

  for (let i = 0; i < SALE_COUNT; i++) {
    const daysAgo = Math.floor(Math.random() * 45);
    const createdAt = new Date(now);
    createdAt.setDate(now.getDate() - daysAgo);
    createdAt.setHours(8 + Math.floor(Math.random() * 12), Math.floor(Math.random() * 60));

    // pick 1–4 in-stock-ish products
    const lineCount = 1 + Math.floor(Math.random() * 4);
    const chosen = new Set<number>();
    const lines: { productId: number; name: string; qty: number; price: number; subtotal: number; unit: string }[] = [];
    let subtotal = 0;
    for (let l = 0; l < lineCount; l++) {
      const p = pick(productRows);
      if (chosen.has(p.id)) continue;
      chosen.add(p.id);
      const qty = 1 + Math.floor(Math.random() * 4);
      const price = Number(p.sellingPrice);
      const lineSub = qty * price;
      subtotal += lineSub;
      lines.push({ productId: p.id, name: p.name, qty, price, subtotal: lineSub, unit: p.unit });
    }
    if (!lines.length) continue;

    const discount = Math.random() < 0.25 ? Math.round((subtotal * 0.05) / 5) * 5 : 0;
    const total = subtotal - discount;
    const customer = Math.random() < 0.75 ? pick(customerRows) : null;
    const invoiceNumber = `INV-${createdAt.getFullYear()}-${String(invoiceCounter++).padStart(5, "0")}`;
    const method = pick([...methods]);

    const [sale] = await db
      .insert(sales)
      .values({
        customerId: customer?.id ?? null,
        invoiceNumber,
        subtotal: String(subtotal),
        discount: String(discount),
        tax: "0",
        totalAmount: String(total),
        paidAmount: String(total),
        changeAmount: "0",
        paymentMethod: method,
        createdAt,
      })
      .returning();

    await db.insert(saleItems).values(
      lines.map((l) => ({
        saleId: sale.id,
        productId: l.productId,
        name: l.name,
        quantity: l.qty,
        unitPrice: String(l.price),
        subtotal: String(l.subtotal),
      }))
    );

    // decrement stock + log
    for (const l of lines) {
      await db
        .update(products)
        .set({ quantity: sql`${products.quantity} - ${l.qty}`, updatedAt: new Date() })
        .where(eq(products.id, l.productId));
      await db.insert(inventoryLogs).values({
        productId: l.productId,
        action: "Sold",
        quantity: -l.qty,
        note: `Sale ${invoiceNumber}`,
        createdAt,
      });
    }
  }
  console.log(`  ✓ Inserted ${SALE_COUNT} sales`);

  // 7) A few refunds
  const recentSales = await db
    .select()
    .from(sales)
    .orderBy(sql`random()`)
    .limit(5);

  let refCounter = 1;
  for (const s of recentSales) {
    const items = await db.select().from(saleItems).where(eq(saleItems.saleId, s.id));
    if (!items.length) continue;
    const item = items[0];
    const qty = 1;
    const subtotal = qty * Number(item.unitPrice);
    const refundNumber = `REF-${new Date().getFullYear()}-${String(refCounter++).padStart(5, "0")}`;

    const [refund] = await db
      .insert(refunds)
      .values({
        saleId: s.id,
        customerId: s.customerId,
        refundNumber,
        refundType: subtotal >= Number(s.totalAmount) ? "Full" : "Partial",
        refundAmount: String(subtotal),
        reason: pick([
          "Damaged Product",
          "Wrong Product",
          "Customer Changed Mind",
          "Billing Mistake",
          "Other",
        ]) as never,
      })
      .returning();

    await db.insert(refundItems).values({
      refundId: refund.id,
      saleItemId: item.id,
      productId: item.productId,
      name: item.name,
      quantity: qty,
      unitPrice: item.unitPrice,
      subtotal: String(subtotal),
    });

    await db
      .update(products)
      .set({ quantity: sql`${products.quantity} + ${qty}`, updatedAt: new Date() })
      .where(eq(products.id, item.productId));
    await db.insert(inventoryLogs).values({
      productId: item.productId,
      action: "Refunded",
      quantity: qty,
      note: `Refund ${refundNumber}`,
    });
  }
  console.log(`  ✓ Inserted ${recentSales.length} refunds`);

  console.log("\n  ✅ Seed complete.");
  console.log(`     Login:  ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);
  console.log("     Reset demo data later with:  npm run seed:clean\n");
  process.exit(0);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
