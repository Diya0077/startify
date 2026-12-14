"use client";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { GstType } from "@/lib/money";

export interface PdfInvoiceInput {
  invoiceNumber: string;
  status: string;
  currency: string;
  gstType: GstType;
  issueDate: string;
  dueDate: string;
  businessSnapshot: {
    name: string;
    gstin?: string;
    address?: string;
    email?: string;
    phone?: string;
  };
  customerSnapshot: {
    name: string;
    email?: string;
    phone?: string;
    gstin?: string;
    address?: string;
  };
  items: Array<{
    name: string;
    quantity: number;
    unitPriceMinor: number;
    taxRateBps: number;
    taxAmountMinor: number;
    totalMinor: number;
  }>;
  subtotalMinor: number;
  discountMinor: number;
  taxTotalMinor: number;
  cgstMinor: number;
  sgstMinor: number;
  igstMinor: number;
  totalMinor: number;
  amountPaidMinor: number;
  balanceDueMinor: number;
  notes?: string;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  const normalized =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => `${c}${c}`)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const num = Number.parseInt(normalized, 16);
  if (Number.isNaN(num)) return [37, 99, 235]; // Startify blue fallback
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function mixWithWhite(rgb: [number, number, number], whiteRatio: number): [number, number, number] {
  return [
    Math.round(rgb[0] * (1 - whiteRatio) + 255 * whiteRatio),
    Math.round(rgb[1] * (1 - whiteRatio) + 255 * whiteRatio),
    Math.round(rgb[2] * (1 - whiteRatio) + 255 * whiteRatio),
  ];
}

function formatPdfMoney(minor: number, currency = "INR"): string {
  const amount = (minor / 100).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const prefix = currency.toUpperCase() === "INR" ? "Rs. " : `${currency.toUpperCase()} `;
  return `${prefix}${amount}`;
}

async function loadImageDataUrl(src?: string): Promise<string | null> {
  if (!src || typeof window === "undefined") return null;
  try {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error("timeout")), 3500);
      img.onload = () => {
        window.clearTimeout(timer);
        resolve();
      };
      img.onerror = () => {
        window.clearTimeout(timer);
        reject(new Error("img error"));
      };
      img.src = src;
    });
    const w = img.naturalWidth || 128;
    const h = img.naturalHeight || 128;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    // Clip to a crisp rounded-xl silhouette so logo corners match Startify's rounded PDF frame
    const r = Math.max(8, Math.round(Math.min(w, h) * 0.22));
    ctx.beginPath();
    if (typeof ctx.roundRect === "function") {
      ctx.roundRect(0, 0, w, h, r);
    } else {
      ctx.moveTo(r, 0);
      ctx.arcTo(w, 0, w, h, r);
      ctx.arcTo(w, h, 0, h, r);
      ctx.arcTo(0, h, 0, 0, r);
      ctx.arcTo(0, 0, w, 0, r);
    }
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}

export async function buildInvoicePdfDoc(
  invoice: PdfInvoiceInput,
  options?: { primaryColor?: string; businessLogoUrl?: string }
): Promise<jsPDF> {
  const accentRgb = hexToRgb(options?.primaryColor || "#2563eb");
  const tintRgb = mixWithWhite(accentRgb, 0.9);
  const darkSlate: [number, number, number] = [15, 23, 42];
  const mutedSlate: [number, number, number] = [100, 116, 139];

  const [bizLogoData, startifyLogoData] = await Promise.all([
    loadImageDataUrl(options?.businessLogoUrl),
    loadImageDataUrl("/logo.png"),
  ]);

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // 1. Branded Header Banner in Business Owner's Theme Color
  doc.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  doc.rect(0, 0, pageWidth, 40, "F");

  // White rounded square logo container on left
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(14, 9, 22, 22, 4, 4, "F");
  if (bizLogoData) {
    doc.addImage(bizLogoData, "PNG", 16, 11, 18, 18);
  } else {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
    const initial = (invoice.businessSnapshot.name || "S").slice(0, 1).toUpperCase();
    doc.text(initial, 25, 22.5, { align: "center" });
  }

  // Business Name & Subtitle
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text(invoice.businessSnapshot.name, 42, 18.5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text("Official GST Tax Invoice & Payment Receipt", 42, 25.5);

  // Invoice Meta on Right
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11.5);
  doc.text("INVOICE", pageWidth - 14, 15.5, { align: "right" });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text(invoice.invoiceNumber, pageWidth - 14, 22, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(
    `Issued: ${new Date(invoice.issueDate).toLocaleDateString()}  |  Due: ${new Date(invoice.dueDate).toLocaleDateString()}`,
    pageWidth - 14,
    28.5,
    { align: "right" }
  );

  // 2. Two-Column Details: Billed To & Payment Details
  let y = 52;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(mutedSlate[0], mutedSlate[1], mutedSlate[2]);
  doc.text("BILLED TO", 14, y);
  doc.text("PAYMENT DETAILS", 118, y);

  y += 6;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
  doc.text(invoice.customerSnapshot.name || "Customer", 14, y);
  doc.text(`Status: ${invoice.status}`, 118, y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(mutedSlate[0], mutedSlate[1], mutedSlate[2]);

  let leftY = y + 5.5;
  if (invoice.customerSnapshot.email) {
    doc.text(invoice.customerSnapshot.email, 14, leftY);
    leftY += 4.8;
  }
  if (invoice.customerSnapshot.phone) {
    doc.text(invoice.customerSnapshot.phone, 14, leftY);
    leftY += 4.8;
  }
  if (invoice.customerSnapshot.gstin) {
    doc.text(`GSTIN: ${invoice.customerSnapshot.gstin}`, 14, leftY);
    leftY += 4.8;
  }
  if (invoice.customerSnapshot.address) {
    doc.text(invoice.customerSnapshot.address, 14, leftY, { maxWidth: 90 });
    leftY += 5.5;
  }

  let rightY = y + 5.5;
  doc.text(`Tax Mode: ${invoice.gstType.replace("_", " ")}`, 118, rightY);
  rightY += 4.8;
  if (invoice.businessSnapshot.gstin) {
    doc.text(`Seller GSTIN: ${invoice.businessSnapshot.gstin}`, 118, rightY);
    rightY += 4.8;
  }
  if (invoice.businessSnapshot.address) {
    doc.text(invoice.businessSnapshot.address, 118, rightY, { maxWidth: 78 });
    rightY += 5.5;
  }

  // 3. Itemized Table via jspdf-autotable
  const tableStartY = Math.max(leftY, rightY, 76) + 6;

  autoTable(doc, {
    startY: tableStartY,
    margin: { left: 14, right: 14 },
    head: [["Description", "Qty", "Rate", "GST", "Amount"]],
    body: invoice.items.map((item) => [
      item.name,
      String(item.quantity),
      formatPdfMoney(item.unitPriceMinor, invoice.currency),
      `${(item.taxRateBps / 100).toFixed(0)}%`,
      formatPdfMoney(item.totalMinor, invoice.currency),
    ]),
    styles: {
      font: "helvetica",
      fontSize: 9.5,
      textColor: darkSlate,
      cellPadding: { top: 4, bottom: 4, left: 4, right: 4 },
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: tintRgb,
      textColor: accentRgb,
      fontStyle: "bold",
      fontSize: 9,
      lineWidth: 0,
    },
    columnStyles: {
      1: { halign: "center", cellWidth: 16 },
      2: { halign: "right", cellWidth: 32 },
      3: { halign: "center", cellWidth: 18 },
      4: { halign: "right", fontStyle: "bold", cellWidth: 34 },
    },
    theme: "grid",
  });

  const lastTableY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? tableStartY + 30;

  // 4. GST Summary & Branded Tinted Total Card (Right-Aligned)
  let sumY = lastTableY + 10;
  const boxX = pageWidth - 96;
  const boxW = 82;

  const summaryRows: Array<[string, string]> = [
    ["Subtotal", formatPdfMoney(invoice.subtotalMinor, invoice.currency)],
  ];
  if (invoice.discountMinor > 0) {
    summaryRows.push(["Discount", `-${formatPdfMoney(invoice.discountMinor, invoice.currency)}`]);
  }
  if (invoice.cgstMinor > 0) {
    summaryRows.push(["CGST", formatPdfMoney(invoice.cgstMinor, invoice.currency)]);
  }
  if (invoice.sgstMinor > 0) {
    summaryRows.push(["SGST", formatPdfMoney(invoice.sgstMinor, invoice.currency)]);
  }
  if (invoice.igstMinor > 0) {
    summaryRows.push(["IGST", formatPdfMoney(invoice.igstMinor, invoice.currency)]);
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  for (const [label, val] of summaryRows) {
    doc.setTextColor(mutedSlate[0], mutedSlate[1], mutedSlate[2]);
    doc.text(label, boxX + 2, sumY);
    doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
    doc.text(val, boxX + boxW - 2, sumY, { align: "right" });
    sumY += 5.5;
  }

  // Highlighted Tinted Pill Card for Total (Matching Aksha Docs reference card)
  sumY += 2;
  doc.setFillColor(tintRgb[0], tintRgb[1], tintRgb[2]);
  doc.roundedRect(boxX, sumY, boxW, 18, 3, 3, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  doc.text(invoice.balanceDueMinor === 0 ? "TOTAL PAID" : "GRAND TOTAL", boxX + 5, sumY + 10.5);

  doc.setFontSize(12);
  doc.text(
    formatPdfMoney(invoice.totalMinor, invoice.currency),
    boxX + boxW - 5,
    sumY + 10.8,
    { align: "right" }
  );

  sumY += 24;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(16, 185, 129);
  doc.text("Amount Paid", boxX + 2, sumY);
  doc.text(formatPdfMoney(invoice.amountPaidMinor, invoice.currency), boxX + boxW - 2, sumY, {
    align: "right",
  });
  sumY += 5;
  doc.setFont("helvetica", "bold");
  doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
  doc.text("Balance Due", boxX + 2, sumY);
  doc.text(formatPdfMoney(invoice.balanceDueMinor, invoice.currency), boxX + boxW - 2, sumY, {
    align: "right",
  });

  if (invoice.notes) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(mutedSlate[0], mutedSlate[1], mutedSlate[2]);
    doc.text("NOTES & TERMS", 14, lastTableY + 10);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(darkSlate[0], darkSlate[1], darkSlate[2]);
    doc.text(invoice.notes, 14, lastTableY + 15.5, { maxWidth: 85 });
  }

  // 5. Bottom Powered by Startify Branded Footer
  const footerY = pageHeight - 18;
  doc.setDrawColor(226, 232, 240);
  doc.line(14, footerY - 6, pageWidth - 14, footerY - 6);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(mutedSlate[0], mutedSlate[1], mutedSlate[2]);
  const centerX = pageWidth / 2;
  if (startifyLogoData) {
    doc.addImage(startifyLogoData, "PNG", centerX - 38, footerY - 3.6, 5.5, 5.5);
    doc.text("Powered by", centerX - 30.5, footerY + 0.3);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(37, 99, 235);
    doc.text("Startify", centerX - 12.5, footerY + 0.3);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(mutedSlate[0], mutedSlate[1], mutedSlate[2]);
    doc.text(` · ${invoice.businessSnapshot.name}`, centerX - 1.5, footerY + 0.3);
  } else {
    doc.text(`Powered by Startify · ${invoice.businessSnapshot.name}`, centerX, footerY, {
      align: "center",
    });
  }

  return doc;
}

export async function generateInvoicePdfBlobUrl(
  invoice: PdfInvoiceInput,
  options?: { primaryColor?: string; businessLogoUrl?: string }
): Promise<string> {
  const doc = await buildInvoicePdfDoc(invoice, options);
  const blob = doc.output("blob");
  return URL.createObjectURL(blob);
}

export async function downloadInvoicePdf(
  invoice: PdfInvoiceInput,
  options?: { primaryColor?: string; businessLogoUrl?: string }
): Promise<void> {
  const doc = await buildInvoicePdfDoc(invoice, options);
  doc.save(`${invoice.invoiceNumber}.pdf`);
}
