# Startify — Changelog

## [0.3.0] - 2026-12-13
### Added
- Multi-tenant MongoDB models (`User`, `Session`, `Business`, `Membership`, `Invitation`, `Customer`, `Lead`, `LeadActivity`, `Service`, `Staff`, `Booking`, `Invoice`, `Payment`, `Subscription`, `WebhookEvent`, `Website`, `WebsitePage`, `MediaAsset`, `Notification`, `AuditLog`, `AiUsage`).
- Authentication & onboarding routes (`/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password`, `/verify-email`, `/onboarding`, `/accept-invite`, `/api/auth/*`, `/api/workspaces/*`) with `src/proxy.ts` Next.js 16 protection.
- Complete Dashboard UI (`/dashboard/**`): Overview, Website Builder, Customers + 360° Profile, Leads Kanban Pipeline, Bookings Calendar + Availability Engine, Services, GST Invoices + Printable PDF, Payments Ledger, Team & Staff, Analytics (Recharts), Growth Hub (Gemini AI + ImageKit Media Library), and Settings + Razorpay Billing.
- Public business microsites at `/site/[slug]` with ISR caching (`revalidate = 300`) and spam-protected lead capture (`/api/public/site/[slug]/contact`).
- Automated Vitest integration test suite (`tests/auth-and-tenancy.test.ts`, `tests/crm-and-bookings.test.ts`, `tests/billing-and-integrations.test.ts`).

### Fixed
- Resolved all pre-existing and React 19 `react-hooks/set-state-in-effect` ESLint errors, Mongoose v9 `returnDocument` deprecation warnings, and duplicate index warning on `Payment.razorpayPaymentId`.
