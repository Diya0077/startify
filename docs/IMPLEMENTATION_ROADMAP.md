# Startify — Implementation Roadmap

## Milestone 1 — Foundation
- MongoDB Atlas singleton connection & compound index definitions
- Core models: User, Session, Business, Membership, Invitation, AuditLog
- Authentication: Register, Login, Logout, Email Verification, Password Reset, Google OAuth, HttpOnly JWT/DB session cookies, RBAC, Rate limiting
- Onboarding flow & Workspace Switcher

## Milestone 2 — Dashboard & CRM
- Linear/Vercel/Stripe-inspired dark-first Dashboard Shell (`src/app/(dashboard)/dashboard/*`)
- Overview metrics powered by MongoDB aggregations
- Leads CRUD + Kanban Pipeline + Conversion to Customer (with duplicate prevention)
- Customers CRUD + Profile drawer/page (notes, activity timeline, booking & invoice history)

## Milestone 3 — Business Operations
- Services CRUD + Categories + Staff assignments
- Staff management + Weekly availability schedules & break periods
- Booking engine with server-side availability slot calculation & atomic overlap locking
- Calendar views (Daily, Weekly, Monthly)
- GST-ready Invoicing (integer minor-unit math, immutable customer/business snapshots, printable/downloadable PDF view) & Customer Payments

## Milestone 4 — External Integrations
- Razorpay SaaS Subscriptions (checkout order/subscription, HMAC signature verification, idempotent webhooks, billing UI)
- ImageKit Direct Browser Uploads (server-signed auth params, `MediaAsset` registry, `MediaUploader` component, tenant-scoped deletion)
- Resend Transactional Emails (verification, password reset, invites, bookings, invoices, payments, subscription updates)
- Google Gemini via Vercel AI SDK (`ai` + `@ai-sdk/google`), Growth Hub AI Assistant, plan-gated usage limits

## Milestone 5 — Growth Features
- Template-driven Website Builder & Editor (sections, SEO, WhatsApp, Maps, gallery, testimonials, FAQs)
- Public Business Microsites at `/site/[slug]` with tag-based cache invalidation & public contact -> CRM Lead
- Industry Module System (10 configured industries; Salon completed as primary demonstration module)
- Analytics dashboard (MongoDB aggregations + Recharts)
- Backend Subscription Entitlements Enforcement across all resources

## Milestone 6 — Production Readiness
- Vitest unit & integration test suite (Auth, Multi-tenancy isolation, CRM, Bookings conflict guard, GST invoicing, Razorpay signature & idempotency, ImageKit auth, Public websites)
- Security & Vercel Active CPU performance audits
- Production build verification & deployment guide
