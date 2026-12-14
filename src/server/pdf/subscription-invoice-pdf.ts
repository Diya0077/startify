import fs from "node:fs";
import path from "node:path";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export interface ServerSubscriptionInvoicePdfInput {
  invoiceNumber: string;
  status: string;
  currency: string;
  issueDate: string;
  dueDate: string;
  businessSnapshot: {
    name: string;
    legalName?: string;
    gstin?: string;
    email?: string;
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
  taxTotalMinor: number;
  cgstMinor: number;
  sgstMinor: number;
  totalMinor: number;
  amountPaidMinor: number;
  balanceDueMinor: number;
  notes?: string;
}

function formatPdfMoney(minor: number, currency = "INR"): string {
  const amount = (minor / 100).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const prefix = currency.toUpperCase() === "INR" ? "Rs. " : `${currency.toUpperCase()} `;
  return `${prefix}${amount}`;
}

export function generateServerSubscriptionInvoicePdfBuffer(
  invoice: ServerSubscriptionInvoicePdfInput
): Buffer {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const marginX = 40;
  const brand: [number, number, number] = [37, 99, 235];

  doc.setFillColor(248, 250, 252);
  doc.rect(0, 0, pageW, 118, "F");
  doc.setFillColor(...brand);
  doc.rect(0, 0, pageW, 6, "F");

  let headerTextX = marginX;
  try {
    const logoPath = path.join(process.cwd(), "public", "logo.png");
    if (fs.existsSync(logoPath)) {
      const logoBase64 = `data:image/png;base64,${fs.readFileSync(logoPath).toString("base64")}`;
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(marginX, 20, 46, 46, 9, 9, "F");
      doc.addImage(logoBase64, "PNG", marginX + 4, 24, 38, 38);
      doc.setDrawColor(255, 255, 255);
      doc.setLineWidth(2.5);
      doc.roundedRect(marginX + 3, 23, 40, 40, 7, 7, "S");
      headerTextX = marginX + 58;
    }
  } catch {
    // Logo optional if missing
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text(invoice.businessSnapshot.name || "Startify Technologies", headerTextX, 41);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    [invoice.businessSnapshot.legalName || "Startify SaaS Platform", invoice.businessSnapshot.email]
      .filter(Boolean)
      .join(" · "),
    headerTextX,
    56
  );
  if (invoice.businessSnapshot.gstin) {
    doc.text(`GSTIN: ${invoice.businessSnapshot.gstin}`, headerTextX, 68);
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.setTextColor(...brand);
  doc.text("TAX INVOICE", pageW - marginX, 42, { align: "right" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(`#${invoice.invoiceNumber}`, pageW - marginX, 58, { align: "right" });

  const statusText = (invoice.status || "PAID").toUpperCase();
  const isPaid = statusText === "PAID";
  doc.setFillColor(...(isPaid ? ([16, 185, 129] as [number, number, number]) : brand));
  doc.roundedRect(pageW - marginX - 66, 66, 66, 18, 4, 4, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.text(statusText, pageW - marginX - 33, 78, { align: "center" });

  doc.setDrawColor(226, 232, 240);
  doc.line(0, 118, pageW, 118);

  let y = 142;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text("BILLED TO (WORKSPACE)", marginX, y);
  doc.text("INVOICE DETAILS", pageW - marginX - 180, y);

  y += 14;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(invoice.customerSnapshot.name || "Workspace Owner", marginX, y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  let custY = y + 14;
  if (invoice.customerSnapshot.email) {
    doc.text(invoice.customerSnapshot.email, marginX, custY);
    custY += 13;
  }
  if (invoice.customerSnapshot.phone) {
    doc.text(invoice.customerSnapshot.phone, marginX, custY);
    custY += 13;
  }
  if (invoice.customerSnapshot.gstin) {
    doc.text(`GSTIN: ${invoice.customerSnapshot.gstin}`, marginX, custY);
    custY += 13;
  }
  if (invoice.customerSnapshot.address) {
    const lines = doc.splitTextToSize(invoice.customerSnapshot.address, 250) as string[];
    doc.text(lines, marginX, custY);
    custY += lines.length * 12;
  }

  let metaY = y;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`Issue Date: ${new Date(invoice.issueDate).toLocaleDateString("en-IN")}`, pageW - marginX - 180, metaY);
  metaY += 14;
  doc.text(`Tax Regime: GST 18% (CGST + SGST)`, pageW - marginX - 180, metaY);
  metaY += 14;
  doc.text(`Currency: ${invoice.currency || "INR"}`, pageW - marginX - 180, metaY);

  const tableStartY = Math.max(custY, metaY) + 18;
  autoTable(doc, {
    startY: tableStartY,
    margin: { left: marginX, right: marginX },
    headStyles: { fillColor: brand, textColor: [255, 255, 255], fontSize: 8.5, fontStyle: "bold" },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59], cellPadding: 8 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    head: [["Plan / Service", "Qty", "Taxable Amt", "GST (18%)", "Total"]],
    body: invoice.items.map((item) => [
      item.name,
      String(item.quantity),
      formatPdfMoney(item.unitPriceMinor, invoice.currency),
      formatPdfMoney(item.taxAmountMinor, invoice.currency),
      formatPdfMoney(item.totalMinor, invoice.currency),
    ]),
  });

  const lastY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ??
    tableStartY + 80;
  let sumY = lastY + 22;
  const sumLabelX = pageW - marginX - 175;
  const sumValX = pageW - marginX;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text("Taxable Subtotal", sumLabelX, sumY);
  doc.text(formatPdfMoney(invoice.subtotalMinor, invoice.currency), sumValX, sumY, { align: "right" });
  sumY += 16;

  doc.text("CGST (9%)", sumLabelX, sumY);
  doc.text(formatPdfMoney(invoice.cgstMinor, invoice.currency), sumValX, sumY, { align: "right" });
  sumY += 15;

  doc.text("SGST (9%)", sumLabelX, sumY);
  doc.text(formatPdfMoney(invoice.sgstMinor, invoice.currency), sumValX, sumY, { align: "right" });
  sumY += 14;

  doc.setFillColor(239, 246, 255);
  doc.roundedRect(sumLabelX - 10, sumY - 12, 185, 28, 4, 4, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...brand);
  doc.text("Grand Total", sumLabelX, sumY + 6);
  doc.text(formatPdfMoney(invoice.totalMinor, invoice.currency), sumValX - 6, sumY + 6, {
    align: "right",
  });

  if (invoice.notes) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`Notes: ${invoice.notes}`, marginX, sumY + 40);
  }

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    "Startify Technologies · Download anytime from Dashboard -> Settings -> Billing & Subscription",
    pageW / 2,
    pageH - 28,
    { align: "center" }
  );

  return Buffer.from(doc.output("arraybuffer"));
}
