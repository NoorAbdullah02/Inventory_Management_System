import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export interface ShopInfo {
  shopName: string;
  shopLogo: string | null;
  shopAddress: string | null;
  phone: string | null;
  email: string | null;
  footerText: string | null;
  currency: string;
}

interface InvoiceLine {
  name: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  unit?: string | null;
}

interface InvoicePayload {
  shop: ShopInfo;
  invoiceNumber: string;
  date: Date;
  customerName: string | null;
  customerPhone: string | null;
  items: InvoiceLine[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  paidAmount: number;
  changeAmount: number;
  paymentMethod: string;
}

interface RefundPayload {
  shop: ShopInfo;
  refundNumber: string;
  invoiceNumber: string;
  date: Date;
  customerName: string | null;
  items: InvoiceLine[];
  refundAmount: number;
  reason: string;
}

const INK = "#0f172a";
const MUTED = "#64748b";
const LINE = "#e2e8f0";
const ACCENT = "#4f46e5";

function money(v: number, currency = "৳") {
  const n = Number(v || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${currency}${n}`;
}

function logoPath(): Buffer | null {
  const candidate = path.resolve(__dirname, "../../../uploads/logo.png");
  try {
    if (fs.existsSync(candidate)) return fs.readFileSync(candidate);
  } catch {
    /* ignore */
  }
  return null;
}

function header(doc: PDFKit.PDFDocument, shop: ShopInfo, title: string, docNo: string) {
  const left = 50;
  const top = 46;

  // Logo (uploaded shop logo, otherwise a drawn indigo badge with initials)
  const logo = shop.shopLogo ? safeLogo(shop.shopLogo) : null;
  if (logo) {
    try {
      doc.image(logo, left, top, { width: 48, height: 48 });
    } catch {
      drawBadge(doc, left, top, shop.shopName);
    }
  } else {
    drawBadge(doc, left, top, shop.shopName);
  }

  doc
    .fillColor(INK)
    .font("Helvetica-Bold")
    .fontSize(18)
    .text(shop.shopName || "SmartStock POS", left + 60, top);

  doc
    .fillColor(MUTED)
    .font("Helvetica")
    .fontSize(9)
    .text([shop.shopAddress, shop.phone, shop.email].filter(Boolean).join("  •  "), left + 60, top + 24, {
      width: 320,
    });

  // Right side: document title + number
  doc
    .fillColor(INK)
    .font("Helvetica-Bold")
    .fontSize(11)
    .text(title.toUpperCase(), 400, top, { align: "right", width: 150 });

  doc
    .fillColor(ACCENT)
    .font("Helvetica-Bold")
    .fontSize(13)
    .text(docNo, 400, top + 16, { align: "right", width: 150 });

  // Divider
  doc.moveTo(50, 110).lineTo(550, 110).strokeColor(LINE).lineWidth(1).stroke();
}

function drawBadge(doc: PDFKit.PDFDocument, x: number, y: number, name: string) {
  const initials = (name || "SP")
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  doc.roundedRect(x, y, 48, 48, 10).fill(ACCENT);
  doc.fillColor("#fff").font("Helvetica-Bold").fontSize(18).text(initials, x, y + 13, {
    width: 48,
    align: "center",
  });
}

function safeLogo(url: string): Buffer | null {
  if (!url) return null;
  // `/uploads/<file>`
  const fileName = url.split("/uploads/")[1];
  if (!fileName) return null;
  const full = path.resolve(__dirname, "../../../uploads", fileName);
  try {
    if (fs.existsSync(full)) return fs.readFileSync(full);
  } catch {
    /* ignore */
  }
  return null;
}

async function appendQR(doc: PDFKit.PDFDocument, text: string, x: number, y: number) {
  try {
    const png = await QRCode.toBuffer(text, { margin: 1, width: 120, errorCorrectionLevel: "M" });
    doc.image(png, x, y, { width: 70, height: 70 });
    doc.fillColor(MUTED).font("Helvetica").fontSize(7).text("Scan to verify", x, y + 72, {
      width: 70,
      align: "center",
    });
  } catch {
    /* QR is non-critical */
  }
}

function buildDoc(): PDFKit.PDFDocument {
  return new PDFDocument({ size: "A4", margin: 50, bufferPages: true });
}

/** INVOICE ──────────────────────────────────────────────────────────────── */
export async function buildInvoice(p: InvoicePayload): Promise<PDFKit.PDFDocument> {
  const doc = buildDoc();
  header(doc, p.shop, "Invoice", p.invoiceNumber);

  // Meta block
  doc
    .fillColor(MUTED)
    .font("Helvetica")
    .fontSize(9)
    .text(
      `Date: ${p.date.toLocaleDateString()}    Time: ${p.date.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })}    Payment: ${p.paymentMethod}`,
      50,
      124
    );

  // Customer
  doc
    .fillColor(INK)
    .font("Helvetica-Bold")
    .fontSize(10)
    .text("Bill To", 50, 150);
  doc
    .fillColor(INK)
    .font("Helvetica")
    .fontSize(10)
    .text(p.customerName || "Walk-in Customer", 50, 166);
  if (p.customerPhone)
    doc.fillColor(MUTED).text(p.customerPhone, 50, 180);

  // Items table
  const tableTop = 210;
  const colX = { name: 50, qty: 320, price: 400, total: 500 };
  doc.font("Helvetica-Bold").fontSize(9).fillColor(MUTED);
  doc.text("PRODUCT", colX.name, tableTop);
  doc.text("QTY", colX.qty, tableTop, { width: 70, align: "right" });
  doc.text("UNIT PRICE", colX.price, tableTop, { width: 80, align: "right" });
  doc.text("TOTAL", colX.total, tableTop, { width: 50, align: "right" });
  doc.moveTo(50, tableTop + 14).lineTo(550, tableTop + 14).strokeColor(LINE).stroke();

  let y = tableTop + 24;
  doc.font("Helvetica").fontSize(10).fillColor(INK);
  for (const it of p.items) {
    doc.text(it.name, colX.name, y, { width: 260 });
    doc.text(`${it.quantity} ${it.unit ?? ""}`.trim(), colX.qty, y, { width: 70, align: "right" });
    doc.text(money(it.unitPrice, p.shop.currency), colX.price, y, { width: 80, align: "right" });
    doc.text(money(it.subtotal, p.shop.currency), colX.total, y, { width: 50, align: "right" });
    y += 22;
  }
  doc.moveTo(50, y).lineTo(550, y).strokeColor(LINE).stroke();

  // Summary (right aligned box)
  const sx = 360;
  let sy = y + 16;
  const row = (label: string, value: string, bold = false) => {
    doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(10).fillColor(MUTED).text(label, sx, sy);
    doc.fillColor(INK).text(value, sx + 90, sy, { width: 100, align: "right" });
    sy += 20;
  };
  row("Subtotal", money(p.subtotal, p.shop.currency));
  if (p.discount > 0) row("Discount", `- ${money(p.discount, p.shop.currency)}`);
  if (p.tax > 0) row("Tax", money(p.tax, p.shop.currency));
  doc.moveTo(sx, sy - 6).lineTo(550, sy - 6).strokeColor(LINE).stroke();
  row("Grand Total", money(p.total, p.shop.currency), true);
  if (p.paidAmount > 0) row("Paid", money(p.paidAmount, p.shop.currency));
  if (p.changeAmount > 0) row("Change", money(p.changeAmount, p.shop.currency));

  // QR + footer
  await appendQR(doc, `INV:${p.invoiceNumber}`, 50, sy + 10);

  doc
    .fillColor(MUTED)
    .font("Helvetica")
    .fontSize(9)
    .text(p.shop.footerText || "Thank You For Shopping", 50, 770, { align: "center", width: 500 });

  doc.end();
  return doc;
}

/** REFUND RECEIPT ───────────────────────────────────────────────────────── */
export async function buildRefund(p: RefundPayload): Promise<PDFKit.PDFDocument> {
  const doc = buildDoc();
  header(doc, p.shop, "Refund Receipt", p.refundNumber);

  doc
    .fillColor(MUTED)
    .font("Helvetica")
    .fontSize(9)
    .text(
      `Date: ${p.date.toLocaleDateString()}    Time: ${p.date.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })}    Original Invoice: ${p.invoiceNumber}`,
      50,
      124
    );

  doc.fillColor(INK).font("Helvetica-Bold").fontSize(10).text("Refund To", 50, 150);
  doc.font("Helvetica").text(p.customerName || "Walk-in Customer", 50, 166);

  // Reason badge
  doc.roundedRect(50, 196, 200, 20, 6).fill("#fef2f2");
  doc.fillColor("#b91c1c").font("Helvetica-Bold").fontSize(9).text(`Reason: ${p.reason}`, 56, 201, {
    width: 188,
  });

  const tableTop = 234;
  const colX = { name: 50, qty: 320, price: 400, total: 500 };
  doc.font("Helvetica-Bold").fontSize(9).fillColor(MUTED);
  doc.text("PRODUCT", colX.name, tableTop);
  doc.text("QTY", colX.qty, tableTop, { width: 70, align: "right" });
  doc.text("UNIT PRICE", colX.price, tableTop, { width: 80, align: "right" });
  doc.text("TOTAL", colX.total, tableTop, { width: 50, align: "right" });
  doc.moveTo(50, tableTop + 14).lineTo(550, tableTop + 14).strokeColor(LINE).stroke();

  let y = tableTop + 24;
  doc.font("Helvetica").fontSize(10).fillColor(INK);
  for (const it of p.items) {
    doc.text(it.name, colX.name, y, { width: 260 });
    doc.text(`${it.quantity} ${it.unit ?? ""}`.trim(), colX.qty, y, { width: 70, align: "right" });
    doc.text(money(it.unitPrice, p.shop.currency), colX.price, y, { width: 80, align: "right" });
    doc.text(money(it.subtotal, p.shop.currency), colX.total, y, { width: 50, align: "right" });
    y += 22;
  }
  doc.moveTo(50, y).lineTo(550, y).strokeColor(LINE).stroke();

  // Refund amount box
  const sy = y + 16;
  doc.roundedRect(360, sy, 190, 38, 8).fill(ACCENT);
  doc.fillColor("#fff").font("Helvetica").fontSize(9).text("REFUND AMOUNT", 372, sy + 8, { width: 90 });
  doc.font("Helvetica-Bold").fontSize(15).text(money(p.refundAmount, p.shop.currency), 372, sy + 18, {
    width: 170,
    align: "right",
  });

  await appendQR(doc, `REF:${p.refundNumber}`, 50, sy + 4);

  doc
    .fillColor(MUTED)
    .font("Helvetica")
    .fontSize(9)
    .text(p.shop.footerText || "Thank You For Shopping", 50, 770, { align: "center", width: 500 });

  doc.end();
  return doc;
}
