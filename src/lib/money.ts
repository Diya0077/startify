export type GstType = "INTRA_STATE" | "INTER_STATE" | "NONE";

export interface RawInvoiceItemInput {
  serviceId?: string;
  name: string;
  description?: string;
  quantity: number;
  unitPriceMinor: number; // integer paise / cents
  taxRateBps: number; // basis points: 1800 = 18.00%
}

export interface ComputedInvoiceItem extends RawInvoiceItemInput {
  lineSubtotalMinor: number;
  taxAmountMinor: number;
  totalMinor: number;
}

export interface ComputedInvoiceTotals {
  items: ComputedInvoiceItem[];
  subtotalMinor: number;
  discountMinor: number;
  taxableAmountMinor: number;
  taxTotalMinor: number;
  cgstMinor: number;
  sgstMinor: number;
  igstMinor: number;
  totalMinor: number;
}

/**
 * Pure integer minor-unit financial & GST calculator.
 * All intermediate rounding uses Math.round on integer basis points (10_000 bps = 100%).
 */
export function calculateInvoiceTotals(
  rawItems: RawInvoiceItemInput[],
  discountMinorInput: number = 0,
  gstType: GstType = "INTRA_STATE"
): ComputedInvoiceTotals {
  const safeDiscount = Math.max(0, Math.round(discountMinorInput));

  const preItems = rawItems.map((item) => {
    const quantity = Math.max(1, Math.round(item.quantity));
    const unitPriceMinor = Math.max(0, Math.round(item.unitPriceMinor));
    const taxRateBps = gstType === "NONE" ? 0 : Math.max(0, Math.min(10000, Math.round(item.taxRateBps)));
    const lineSubtotalMinor = quantity * unitPriceMinor;
    return {
      ...item,
      quantity,
      unitPriceMinor,
      taxRateBps,
      lineSubtotalMinor,
    };
  });

  const subtotalMinor = preItems.reduce((sum, item) => sum + item.lineSubtotalMinor, 0);
  const discountMinor = Math.min(safeDiscount, subtotalMinor);
  const taxableAmountMinor = subtotalMinor - discountMinor;

  // Allocate discount proportionally across lines so GST sums match line-item breakdown.
  let remainingDiscount = discountMinor;
  const items: ComputedInvoiceItem[] = preItems.map((item, idx) => {
    let lineDiscount = 0;
    if (discountMinor > 0 && subtotalMinor > 0) {
      if (idx === preItems.length - 1) {
        lineDiscount = remainingDiscount;
      } else {
        lineDiscount = Math.round((item.lineSubtotalMinor * discountMinor) / subtotalMinor);
        remainingDiscount -= lineDiscount;
      }
    }
    const lineTaxable = Math.max(0, item.lineSubtotalMinor - lineDiscount);
    const taxAmountMinor =
      gstType === "NONE" ? 0 : Math.round((lineTaxable * item.taxRateBps) / 10000);
    const totalMinor = lineTaxable + taxAmountMinor;
    return {
      ...item,
      lineSubtotalMinor: item.lineSubtotalMinor,
      taxAmountMinor,
      totalMinor,
    };
  });

  const taxTotalMinor = items.reduce((sum, item) => sum + item.taxAmountMinor, 0);

  let cgstMinor = 0;
  let sgstMinor = 0;
  let igstMinor = 0;

  if (gstType === "INTRA_STATE") {
    cgstMinor = Math.floor(taxTotalMinor / 2);
    sgstMinor = taxTotalMinor - cgstMinor;
  } else if (gstType === "INTER_STATE") {
    igstMinor = taxTotalMinor;
  }

  const totalMinor = taxableAmountMinor + taxTotalMinor;

  return {
    items,
    subtotalMinor,
    discountMinor,
    taxableAmountMinor,
    taxTotalMinor,
    cgstMinor,
    sgstMinor,
    igstMinor,
    totalMinor,
  };
}

export function majorToMinor(majorAmount: number): number {
  if (!Number.isFinite(majorAmount)) return 0;
  return Math.round(majorAmount * 100);
}

export function minorToMajor(minorAmount: number): number {
  if (!Number.isFinite(minorAmount)) return 0;
  return minorAmount / 100;
}

export function formatMoney(minorAmount: number, currency: string = "INR"): string {
  const value = minorToMajor(minorAmount);
  try {
    return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: value % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}
