# Startify — System Architecture

## 1. Architectural Overview

Startify is built as a **modular, multi-tenant SaaS application** on Next.js 16 App Router (React 19, TypeScript strict mode, Tailwind CSS 4) with a clear separation between:

1. **Presentation Layer (`src/app/**`, `src/components/**`)**:
   - Static marketing & legal routes (`/`, `/privacy-policy`, `/terms`, `/refund-policy`)
   - Public business microsites (`/site/[slug]`) using cached Server Components and tag-based revalidation
   - Protected workspace dashboard (`/dashboard/**`) and onboarding (`/onboarding`, `/accept-invite`)
2. **Domain Service Layer (`src/server/services/**`)**:
   - Pure TypeScript business logic decoupled from Next.js HTTP primitives, ready for extraction into a standalone Express/Node worker if needed.
   - All tenant queries require a verified `TenantContext` (`userId`, `businessId`, `role`, `permissions`).
3. **Data & Infrastructure Layer (`src/server/db/**`, `src/server/models/**`, `src/server/integrations/**`)**:
   - Cached MongoDB Atlas Mongoose connection singleton (`globalThis` pooling for serverless reuse).
   - External adapters: Razorpay, ImageKit, Resend, Google Gemini (Vercel AI SDK).
4. **Validation & Security Layer (`src/lib/validators/**`, `src/server/security/**`, `src/proxy.ts`)**:
   - Zod v4 request/form schemas.
   - Next.js 16 `proxy.ts` for security headers and lightweight optimistic cookie checks (full auth & RBAC verified server-side in every Route Handler and Server Component).
   - Rate limiting, CSRF origin verification, structured request logging with correlation IDs.

## 2. Directory Layout

```text
src/
  app/
    (auth)/sign-in, sign-up, forgot-password, reset-password, verify-email
    (dashboard)/dashboard/...
    api/...
    onboarding/
    site/[slug]/
  components/
    landing/ (preserved)
    dashboard/
    crm/
    bookings/
    invoices/
    website-builder/
    media/
    ai/
    ui/
  lib/
    constants/ (plans, industries, permissions)
    validators/ (zod schemas)
    money.ts (integer minor-unit & GST calculations)
  server/
    auth/ (session, password, rbac, tenant-context)
    db/ (mongoose singleton)
    models/ (18+ Mongoose models)
    services/ (domain services)
    integrations/ (razorpay, imagekit, resend, gemini)
    security/ (rate-limit, logger, crypto, audit)
```

## 3. Multi-Tenancy & Security Model

- Every business-owned collection includes `businessId: ObjectId` with compound indexes starting with `businessId`.
- Client-supplied `businessId` values are never trusted directly; the active workspace is resolved from the authenticated session (`activeBusinessId` cookie or `x-workspace-id` header) and verified against the `Membership` collection (`status: 'ACTIVE'`).
- Role hierarchy: `OWNER` > `ADMIN` > `MANAGER` > `STAFF` with granular permission checks enforced on every server action and API route.
