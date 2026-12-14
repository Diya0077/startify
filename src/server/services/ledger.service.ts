import { Types } from "mongoose";
import { connectDB } from "@/server/db/mongoose";
import {
  FinancialLedgerEntry,
  type IFinancialLedgerEntry,
  type LedgerCategory,
} from "@/server/models";
import { AppError } from "@/server/security/http";

export const DEFAULT_CREATOR_SHARE_BPS = 8000; // 80.00%
export const DEFAULT_PLATFORM_COMMISSION_BPS = 2000; // 20.00%

export function computeMarketplaceSplitPaise(
  grossAmountMinor: number,
  creatorShareBps: number = DEFAULT_CREATOR_SHARE_BPS
): {
  grossAmountMinor: number;
  creatorShareBps: number;
  platformCommissionBps: number;
  creatorShareMinor: number;
  platformCommissionMinor: number;
} {
  if (!Number.isInteger(grossAmountMinor) || grossAmountMinor < 0) {
    throw new AppError("INVALID_MONETARY_AMOUNT", "Gross amount must be a non-negative integer in paise.", 400);
  }
  const safeCreatorBps = Math.max(0, Math.min(10000, Math.round(creatorShareBps)));
  const platformCommissionBps = 10000 - safeCreatorBps;
  const platformCommissionMinor = Math.round((grossAmountMinor * platformCommissionBps) / 10000);
  const creatorShareMinor = grossAmountMinor - platformCommissionMinor;

  return {
    grossAmountMinor,
    creatorShareBps: safeCreatorBps,
    platformCommissionBps,
    creatorShareMinor,
    platformCommissionMinor,
  };
}

export interface PostLedgerEntryInput {
  businessId?: string;
  actorId?: string;
  category: LedgerCategory;
  direction: "CREDIT" | "DEBIT";
  accountType: IFinancialLedgerEntry["accountType"];
  amountMinor: number;
  currency?: string;
  referenceType: string;
  referenceId: string;
  idempotencyKey: string;
  reversalOfEntryId?: string;
  description: string;
  metadata?: Record<string, unknown>;
}

/**
 * Idempotent, immutable financial ledger posting.
 * Never mutates existing entries; duplicate idempotencyKey returns the existing entry.
 */
export async function postLedgerEntry(input: PostLedgerEntryInput) {
  await connectDB();

  if (!Number.isInteger(input.amountMinor) || input.amountMinor <= 0) {
    throw new AppError(
      "INVALID_MONETARY_AMOUNT",
      "Ledger entry amountMinor must be a positive integer in paise.",
      400
    );
  }

  const existing = await FinancialLedgerEntry.findOne({ idempotencyKey: input.idempotencyKey }).lean();
  if (existing) {
    return { ...existing, id: existing._id.toString(), duplicate: true };
  }

  try {
    const created = await FinancialLedgerEntry.create({
      businessId:
        input.businessId && Types.ObjectId.isValid(input.businessId)
          ? new Types.ObjectId(input.businessId)
          : undefined,
      actorId:
        input.actorId && Types.ObjectId.isValid(input.actorId)
          ? new Types.ObjectId(input.actorId)
          : undefined,
      category: input.category,
      direction: input.direction,
      accountType: input.accountType,
      amountMinor: input.amountMinor,
      currency: input.currency || "INR",
      referenceType: input.referenceType,
      referenceId: input.referenceId,
      idempotencyKey: input.idempotencyKey,
      reversalOfEntryId:
        input.reversalOfEntryId && Types.ObjectId.isValid(input.reversalOfEntryId)
          ? new Types.ObjectId(input.reversalOfEntryId)
          : undefined,
      description: input.description.slice(0, 400),
      metadata: input.metadata,
    });

    return { ...created.toObject(), id: created._id.toString(), duplicate: false };
  } catch (err) {
    if (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      (err as { code?: number }).code === 11000
    ) {
      const winner = await FinancialLedgerEntry.findOne({ idempotencyKey: input.idempotencyKey }).lean();
      if (winner) {
        return { ...winner, id: winner._id.toString(), duplicate: true };
      }
    }
    throw err;
  }
}

export async function postLedgerReversal(params: {
  originalEntryId: string;
  actorId?: string;
  reason: string;
  idempotencyKey: string;
  category?: LedgerCategory;
}) {
  await connectDB();
  if (!Types.ObjectId.isValid(params.originalEntryId)) {
    throw new AppError("INVALID_ID", "Invalid ledger entry ID.", 400);
  }
  const orig = await FinancialLedgerEntry.findById(params.originalEntryId).lean();
  if (!orig) {
    throw new AppError("NOT_FOUND", "Original ledger entry not found.", 404);
  }

  return postLedgerEntry({
    businessId: orig.businessId?.toString(),
    actorId: params.actorId,
    category: params.category ?? orig.category,
    direction: orig.direction === "CREDIT" ? "DEBIT" : "CREDIT",
    accountType: orig.accountType,
    amountMinor: orig.amountMinor,
    currency: orig.currency,
    referenceType: orig.referenceType,
    referenceId: orig.referenceId,
    idempotencyKey: params.idempotencyKey,
    reversalOfEntryId: orig._id.toString(),
    description: `REVERSAL: ${params.reason}`,
    metadata: { originalEntryId: orig._id.toString(), reason: params.reason },
  });
}

export async function listBusinessLedgerEntries(params: {
  businessId: string;
  category?: LedgerCategory;
  limit?: number;
}) {
  await connectDB();
  const filter: Record<string, unknown> = {
    businessId: new Types.ObjectId(params.businessId),
  };
  if (params.category) {
    filter.category = params.category;
  }
  const items = await FinancialLedgerEntry.find(filter)
    .sort({ createdAt: -1 })
    .limit(Math.min(200, Math.max(1, params.limit ?? 50)))
    .lean();

  return items.map((e) => ({ ...e, id: e._id.toString() }));
}
