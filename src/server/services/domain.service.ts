import crypto from "node:crypto";
import dns from "node:dns";
import { Types } from "mongoose";
import { connectDB } from "@/server/db/mongoose";
import { CustomDomain, Website } from "@/server/models";
import { AppError } from "@/server/security/http";
import { getBusinessEntitlements } from "@/server/services/entitlement.service";
import { recordAuditLog } from "@/server/services/audit.service";

const DOMAIN_REGEX = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

export function normalizeDomainInput(raw: string): string {
  let cleaned = raw.trim().toLowerCase();
  cleaned = cleaned.replace(/^https?:\/\//, "");
  cleaned = cleaned.split("/")[0]?.split("?")[0]?.split(":")[0] ?? "";
  cleaned = cleaned.replace(/\.+$/, "");
  if (!cleaned || !DOMAIN_REGEX.test(cleaned)) {
    throw new AppError(
      "INVALID_DOMAIN",
      "Please enter a valid domain name such as www.example.com or example.com.",
      400
    );
  }
  return cleaned;
}

function isApexDomain(domain: string): boolean {
  return domain.split(".").length === 2;
}

function buildDnsRecords(domain: string, token: string) {
  const cnameTarget = process.env.STARTIFY_CNAME_TARGET || "cname.vercel-dns.com";
  const apexIp = process.env.STARTIFY_APEX_IP || "76.76.21.21";
  const apex = isApexDomain(domain);

  return [
    apex
      ? { type: "A" as const, name: "@", value: apexIp, verified: false }
      : {
          type: "CNAME" as const,
          name: domain.split(".")[0] || "www",
          value: cnameTarget,
          verified: false,
        },
    {
      type: "TXT" as const,
      name: `_startify.${domain}`,
      value: `startify-verify=${token}`,
      verified: false,
    },
  ];
}

async function syncDomainWithVercel(domain: string, method: "POST" | "DELETE"): Promise<void> {
  const token = process.env.VERCEL_API_TOKEN;
  const projectId = process.env.VERCEL_PROJECT_ID;
  if (!token || !projectId) return;

  const teamQuery = process.env.VERCEL_TEAM_ID ? `?teamId=${encodeURIComponent(process.env.VERCEL_TEAM_ID)}` : "";
  const url =
    method === "POST"
      ? `https://api.vercel.com/v10/projects/${encodeURIComponent(projectId)}/domains${teamQuery}`
      : `https://api.vercel.com/v9/projects/${encodeURIComponent(projectId)}/domains/${encodeURIComponent(domain)}${teamQuery}`;

  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    ...(method === "POST" ? { body: JSON.stringify({ name: domain }) } : {}),
  });

  if (!res.ok && res.status !== 409 && res.status !== 404) {
    const body = await res.text().catch(() => "");
    throw new AppError("VERCEL_DOMAIN_ERROR", `Hosting domain sync failed: ${body || res.statusText}`, 502);
  }
}

export async function listCustomDomains(businessId: string) {
  await connectDB();
  const bId = new Types.ObjectId(businessId);
  const [{ planId, entitlements }, domains] = await Promise.all([
    getBusinessEntitlements(businessId),
    CustomDomain.find({ businessId: bId }).sort({ isPrimary: -1, createdAt: -1 }).lean(),
  ]);

  return {
    planId,
    maxCustomDomains: entitlements.maxCustomDomains,
    usedCustomDomains: domains.length,
    domains: domains.map((d) => ({ ...d, id: d._id.toString() })),
  };
}

export async function addCustomDomain(businessId: string, actorId: string, rawDomain: string) {
  await connectDB();
  const domain = normalizeDomainInput(rawDomain);
  const bId = new Types.ObjectId(businessId);

  const [{ planId, entitlements }, existingCount, website, conflict] = await Promise.all([
    getBusinessEntitlements(businessId),
    CustomDomain.countDocuments({ businessId: bId }),
    Website.findOne({ businessId: bId }).select("_id").lean(),
    CustomDomain.findOne({ domain }).select("businessId").lean(),
  ]);

  if (!website) {
    throw new AppError("NOT_FOUND", "Website configuration not found.", 404);
  }

  if (entitlements.maxCustomDomains !== null && existingCount >= entitlements.maxCustomDomains) {
    throw new AppError(
      "PLAN_LIMIT_REACHED",
      `Your ${planId} plan allows up to ${entitlements.maxCustomDomains} custom domain(s). Upgrade your plan to connect more domains.`,
      403
    );
  }

  if (conflict) {
    throw new AppError(
      "DOMAIN_TAKEN",
      conflict.businessId.toString() === businessId
        ? "This domain is already connected to your website."
        : "This domain is already connected to another Startify business.",
      409
    );
  }

  const verificationToken = crypto.randomBytes(12).toString("hex");
  const dnsRecords = buildDnsRecords(domain, verificationToken);

  await syncDomainWithVercel(domain, "POST");

  const created = await CustomDomain.create({
    businessId: bId,
    websiteId: website._id,
    domain,
    isPrimary: existingCount === 0,
    status: "PENDING_VERIFICATION",
    verificationToken,
    dnsRecords,
  });

  await recordAuditLog({
    businessId,
    actorId,
    action: "website.domain.added",
    resourceType: "CustomDomain",
    resourceId: created._id.toString(),
    metadata: { domain },
  });

  return { ...created.toObject(), id: created._id.toString() };
}

export async function verifyCustomDomain(businessId: string, actorId: string, domainId: string) {
  await connectDB();
  const record = await CustomDomain.findOne({
    _id: new Types.ObjectId(domainId),
    businessId: new Types.ObjectId(businessId),
  });

  if (!record) {
    throw new AppError("NOT_FOUND", "Custom domain not found.", 404);
  }

  const txtHost = `_startify.${record.domain}`;
  const expectedTxt = `startify-verify=${record.verificationToken}`;
  let txtVerified = false;
  let routingVerified = false;
  let errorMessage: string | undefined;

  try {
    const txtRecords = await dns.promises.resolveTxt(txtHost);
    txtVerified = txtRecords.some((chunks) => chunks.join("") === expectedTxt);
  } catch {
    txtVerified = false;
  }

  const primaryRecord = record.dnsRecords.find((r) => r.type === "CNAME" || r.type === "A");
  if (primaryRecord?.type === "CNAME") {
    try {
      const cnames = await dns.promises.resolveCname(record.domain);
      routingVerified = cnames.some((c) => c.toLowerCase().includes(primaryRecord.value.toLowerCase()));
    } catch {
      routingVerified = false;
    }
  } else if (primaryRecord?.type === "A") {
    try {
      const ips = await dns.promises.resolve4(record.domain);
      routingVerified = ips.includes(primaryRecord.value);
    } catch {
      routingVerified = false;
    }
  }

  record.dnsRecords = record.dnsRecords.map((r) => {
    if (r.type === "TXT") return { ...r, verified: txtVerified };
    return { ...r, verified: routingVerified };
  });
  record.lastCheckedAt = new Date();

  if (txtVerified && routingVerified) {
    record.status = "VERIFIED";
    record.verifiedAt = new Date();
    record.errorMessage = undefined;
  } else {
    record.status = "FAILED";
    const missing: string[] = [];
    if (!txtVerified) missing.push(`TXT record at ${txtHost}`);
    if (!routingVerified) missing.push(`${primaryRecord?.type ?? "DNS"} record for ${record.domain}`);
    errorMessage = `DNS verification pending: missing or unpropagated ${missing.join(" and ")}.`;
    record.errorMessage = errorMessage;
  }

  await record.save();

  await recordAuditLog({
    businessId,
    actorId,
    action: "website.domain.verified",
    resourceType: "CustomDomain",
    resourceId: record._id.toString(),
    metadata: { domain: record.domain, status: record.status },
  });

  return { ...record.toObject(), id: record._id.toString() };
}

export async function setPrimaryCustomDomain(businessId: string, actorId: string, domainId: string) {
  await connectDB();
  const bId = new Types.ObjectId(businessId);
  const target = await CustomDomain.findOne({ _id: new Types.ObjectId(domainId), businessId: bId });
  if (!target) {
    throw new AppError("NOT_FOUND", "Custom domain not found.", 404);
  }
  await CustomDomain.updateMany({ businessId: bId }, { $set: { isPrimary: false } });
  target.isPrimary = true;
  await target.save();

  await recordAuditLog({
    businessId,
    actorId,
    action: "website.domain.primary_set",
    resourceType: "CustomDomain",
    resourceId: target._id.toString(),
    metadata: { domain: target.domain },
  });

  return { ...target.toObject(), id: target._id.toString() };
}

export async function removeCustomDomain(businessId: string, actorId: string, domainId: string) {
  await connectDB();
  const bId = new Types.ObjectId(businessId);
  const target = await CustomDomain.findOneAndDelete({
    _id: new Types.ObjectId(domainId),
    businessId: bId,
  });
  if (!target) {
    throw new AppError("NOT_FOUND", "Custom domain not found.", 404);
  }

  await syncDomainWithVercel(target.domain, "DELETE").catch(() => undefined);

  await recordAuditLog({
    businessId,
    actorId,
    action: "website.domain.removed",
    resourceType: "CustomDomain",
    resourceId: target._id.toString(),
    metadata: { domain: target.domain },
  });

  return { removed: true };
}

export async function resolveWebsiteSlugByHost(hostname: string): Promise<string | null> {
  const cleanHost = hostname.trim().toLowerCase().split(":")[0] ?? "";
  if (!cleanHost || cleanHost === "localhost" || cleanHost.endsWith(".vercel.app")) {
    return null;
  }
  await connectDB();
  const domainDoc = await CustomDomain.findOne({
    domain: cleanHost,
    status: "VERIFIED",
  })
    .select("websiteId")
    .lean();

  if (!domainDoc) return null;
  const website = await Website.findById(domainDoc.websiteId).select("slug status").lean();
  if (!website || website.status !== "PUBLISHED") return null;
  return website.slug;
}
