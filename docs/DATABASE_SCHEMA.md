# Startify — Database Schema (MongoDB / Mongoose)

All monetary amounts are stored as **integers in minor units** (e.g., paise for INR, cents for USD) to eliminate floating-point rounding errors. All business-owned entities carry `businessId` (`ObjectId`, indexed).

## Core Identity & Multi-Tenancy
- **User**: `name`, `email` (unique lowercase), `passwordHash`, `avatar`, `emailVerified`, `emailVerificationTokenHash`, `emailVerificationExpires`, `passwordResetTokenHash`, `passwordResetExpires`, `authenticationProviders[]`, `status` (`ACTIVE` | `SUSPENDED`), `lastLoginAt`.
- **Session**: `userId`, `tokenHash` (unique), `activeBusinessId`, `userAgent`, `ipAddress`, `expiresAt` (TTL index), `revokedAt`.
- **Business**: `name`, `slug` (unique), `industry`, `logo`, `description`, `email`, `phone`, `address`, `website`, `timezone`, `currency`, `taxInformation` (`gstin`, `pan`, `legalName`, `defaultTaxRateBps`, `placeOfSupply`), `ownerId`, `subscriptionId`, `workingHours[]`, `holidays[]`, `settings` (`bookingBufferMinutes`, `whatsappNumber`, `googleMapsUrl`, `customModuleConfig`).
- **Membership**: `userId`, `businessId`, `role` (`OWNER` | `ADMIN` | `MANAGER` | `STAFF`), `permissions[]`, `invitationStatus` (`ACTIVE` | `INVITED` | `SUSPENDED`), `joinedAt`. Unique compound index: `{ userId: 1, businessId: 1 }`.
- **Invitation**: `businessId`, `email`, `role`, `permissions[]`, `tokenHash` (unique), `invitedBy`, `status` (`PENDING` | `ACCEPTED` | `EXPIRED` | `REVOKED`), `expiresAt`.

## CRM & Operations
- **Customer**: `businessId`, `name`, `email`, `phone`, `company`, `tags[]`, `notes`, `source`, `totalBookings`, `totalSpentMinor`, `lastVisitAt`, `createdBy`. Compound indexes on `{ businessId: 1, email: 1 }`, `{ businessId: 1, phone: 1 }`.
- **Lead**: `businessId`, `name`, `email`, `phone`, `source` (`WEBSITE` | `MANUAL` | `WHATSAPP` | `REFERRAL` | `IMPORT`), `status` (`NEW` | `CONTACTED` | `QUALIFIED` | `CONVERTED` | `LOST`), `assignedTo`, `followUpDate`, `estimatedValueMinor`, `notes`, `convertedCustomerId`, `convertedAt`.
- **LeadActivity**: `businessId`, `leadId`, `customerId`, `type`, `title`, `description`, `actorId`, `metadata`.
- **Service**: `businessId`, `name`, `description`, `priceMinor`, `durationMinutes`, `category`, `image`, `isAvailable`, `assignedStaffIds[]`, `taxRateBps`.
- **Staff**: `businessId`, `userId` (optional link), `name`, `email`, `phone`, `roleTitle`, `avatar`, `bio`, `specialties[]`, `isActive`, `availability[]` (day-of-week schedules), `breakPeriods[]`.
- **Booking**: `businessId`, `customerId`, `serviceId`, `staffId`, `startTime`, `endTime`, `bufferEndTime`, `timezone`, `status` (`PENDING` | `CONFIRMED` | `COMPLETED` | `CANCELLED` | `NO_SHOW`), `priceMinor`, `notes`, `source`. Indexed on `{ businessId: 1, staffId: 1, startTime: 1, endTime: 1 }` for atomic conflict checks.

## Billing, Subscriptions & Payments
- **Invoice**: `businessId`, `customerId`, `bookingId`, `invoiceNumber` (unique per business), `status` (`DRAFT` | `SENT` | `PARTIALLY_PAID` | `PAID` | `OVERDUE` | `CANCELLED`), `currency`, `issueDate`, `dueDate`, `businessSnapshot`, `customerSnapshot`, `items[]` (embedded `InvoiceItem`: `serviceId`, `name`, `description`, `quantity`, `unitPriceMinor`, `taxRateBps`, `taxAmountMinor`, `totalMinor`), `discountMinor`, `subtotalMinor`, `taxTotalMinor`, `cgstMinor`, `sgstMinor`, `igstMinor`, `totalMinor`, `amountPaidMinor`, `balanceDueMinor`, `notes`, `gstType` (`INTRA_STATE` | `INTER_STATE` | `NONE`).
- **Payment**: `businessId`, `invoiceId`, `subscriptionId`, `flow` (`BUSINESS_CUSTOMER` | `SAAS_SUBSCRIPTION`), `amountMinor`, `currency`, `method` (`CASH` | `UPI` | `CARD` | `BANK_TRANSFER` | `RAZORPAY`), `status` (`PENDING` | `CAPTURED` | `FAILED` | `REFUNDED`), `razorpayOrderId`, `razorpayPaymentId`, `razorpaySignatureVerified`, `paidAt`, `reference`, `notes`.
- **Subscription**: `businessId` (unique), `planId` (`FREE` | `STARTER` | `GROWTH` | `SCALE` | `ENTERPRISE`), `billingInterval` (`MONTHLY` | `YEARLY`), `status` (`ACTIVE` | `TRIALING` | `PAST_DUE` | `CANCELLED` | `PENDING`), `razorpayCustomerId`, `razorpaySubscriptionId`, `razorpayPlanId`, `lastPaymentId`, `currentPeriodStart`, `currentPeriodEnd`, `cancelAtPeriodEnd`, `cancelledAt`, `customLimits`.
- **WebhookEvent**: `provider` (`RAZORPAY`), `eventId` (unique), `eventType`, `payloadHash`, `processedAt`, `status`.

## Website, Media, Notifications & Audit
- **Website**: `businessId` (unique), `slug` (unique), `templateId`, `theme`, `branding`, `sections` (hero, about, services, pricing, gallery, testimonials, faqs, contact), `seo`, `status` (`DRAFT` | `PUBLISHED`), `publishedAt`.
- **WebsitePage**: `businessId`, `websiteId`, `slug`, `title`, `sections[]`, `seo`, `isPublished`.
- **MediaAsset**: `businessId`, `uploadedBy`, `imageKitFileId`, `fileName`, `originalName`, `fileType`, `mimeType`, `size`, `width`, `height`, `url`, `thumbnailUrl`, `folder`, `category`.
- **Notification**: `businessId`, `userId`, `channel` (`EMAIL` | `IN_APP`), `type`, `recipient`, `subject`, `status` (`QUEUED` | `SENT` | `FAILED` | `SKIPPED`), `idempotencyKey` (unique sparse), `readAt`, `error`.
- **AuditLog**: `businessId`, `actorId`, `action`, `resourceType`, `resourceId`, `status`, `ipAddress`, `metadata`.
- **AiUsage**: `businessId`, `userId`, `monthKey`, `feature`, `promptTokens`, `completionTokens`, `totalTokens`, `estimatedCostUsd`.
