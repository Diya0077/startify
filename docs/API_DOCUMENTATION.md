# Startify — API Documentation

All protected endpoints return JSON `{ ok: boolean, data?: ..., error?: { code: string, message: string, details?: unknown } }` and attach `x-request-id` for tracing.

## Health & System
- `GET /api/health` — Readiness check (DB connectivity & configuration status; no secrets exposed).

## Authentication (`/api/auth/*`)
- `POST /api/auth/register` — Create user, hash password, issue verification token, send verification email, set HttpOnly session cookie.
- `POST /api/auth/login` — Rate-limited login, verify bcrypt hash, create session, set cookie.
- `POST /api/auth/logout` — Revoke session in DB and clear cookie.
- `GET /api/auth/me` — Get current user, memberships, and active workspace.
- `POST /api/auth/verify-email` — Verify email token.
- `POST /api/auth/forgot-password` — Issue password reset token & email (constant-time response).
- `POST /api/auth/reset-password` — Reset password using valid token & revoke existing sessions.
- `POST /api/auth/change-password` — Authenticated password change.
- `GET /api/auth/google` & `GET /api/auth/google/callback` — Google OAuth 2.0 flow when configured.

## Workspaces & Team (`/api/workspaces/*`, `/api/team/*`)
- `GET /api/workspaces` — List user's active workspaces.
- `POST /api/workspaces` — Create new business workspace (enforces plan workspace limit), seed default Website & Salon/industry templates, set active workspace cookie.
- `POST /api/workspaces/switch` — Switch active workspace (verifies membership).
- `GET /api/business` & `PATCH /api/business` — Read/update active business profile, working hours, holidays, tax/GSTIN.
- `GET /api/team` — List members and pending invitations.
- `POST /api/team/invite` — Invite member with role (`ADMIN` | `MANAGER` | `STAFF`).
- `POST /api/team/accept` — Accept invitation token.
- `PATCH /api/team/[memberId]` & `DELETE /api/team/[memberId]` — Update role/permissions or remove member.

## CRM (`/api/customers/*`, `/api/leads/*`)
- `GET /api/customers` / `POST /api/customers` — Paginated search & create customer (plan limit enforced).
- `GET /api/customers/[id]` / `PATCH /api/customers/[id]` / `DELETE /api/customers/[id]` — Customer profile + bookings/invoices/activity.
- `GET /api/leads` / `POST /api/leads` — Paginated search, status filter & create lead.
- `PATCH /api/leads/[id]` / `DELETE /api/leads/[id]` — Update lead stage/assignee/follow-up.
- `POST /api/leads/[id]/convert` — Convert lead into Customer (deduplicates by email/phone).

## Operations (`/api/services/*`, `/api/staff/*`, `/api/bookings/*`)
- `GET /api/services` / `POST /api/services` / `PATCH /api/services/[id]` / `DELETE /api/services/[id]`
- `GET /api/staff` / `POST /api/staff` / `PATCH /api/staff/[id]` / `DELETE /api/staff/[id]`
- `GET /api/bookings` / `POST /api/bookings` — List bookings & create booking with server-side availability + atomic staff overlap prevention.
- `GET /api/bookings/availability` — Compute available time slots for date + service + staff.
- `PATCH /api/bookings/[id]` / `DELETE /api/bookings/[id]` — Confirm, reschedule, cancel, or mark complete/no-show.

## Invoicing & Payments (`/api/invoices/*`, `/api/payments/*`)
- `GET /api/invoices` / `POST /api/invoices` — Paginated invoices & create GST invoice with immutable snapshots.
- `GET /api/invoices/[id]` / `PATCH /api/invoices/[id]` / `DELETE /api/invoices/[id]`
- `GET /api/payments` / `POST /api/payments` — Record customer payments & update invoice balance atomically.

## Integrations & Growth
- `GET /api/subscriptions` — Current plan, usage vs limits, billing history.
- `POST /api/subscriptions/checkout` — Create Razorpay subscription or checkout order.
- `POST /api/subscriptions/verify` — Verify Razorpay HMAC signature & activate plan.
- `POST /api/subscriptions/cancel` — Cancel subscription at period end.
- `POST /api/webhooks/razorpay` — Raw-body HMAC webhook handler with `WebhookEvent` idempotency.
- `GET /api/media` / `POST /api/media/auth` / `POST /api/media` / `DELETE /api/media/[id]` — ImageKit signed browser upload & tenant-isolated asset registry.
- `GET /api/website` / `PATCH /api/website` / `POST /api/website/publish` — Website builder CRUD & ISR cache invalidation.
- `POST /api/public/site/[slug]/contact` — Public contact form -> CRM Lead (rate-limited + spam-protected).
- `GET /api/analytics` — MongoDB aggregation metrics (`today`, `7d`, `30d`, `90d`, `custom`).
- `POST /api/ai/generate` — Authenticated, plan-gated Gemini AI copy generator.
- `GET /api/notifications` / `PATCH /api/notifications` — In-app notification feed & mark-read.
