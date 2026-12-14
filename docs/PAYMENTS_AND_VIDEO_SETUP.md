# Startify Payments, Creator Payouts & Multi-Provider Video Setup Guide

## 1. Financial Architecture Separation

Startify enforces four independent financial flows using integer paise (`100 paise = ₹1`) and an immutable `FinancialLedgerEntry` ledger:

1. **SaaS Subscription Billing (`SAAS_SUBSCRIPTION`)**: Business Owner → Startify (`PLATFORM_SAAS`).
2. **LMS Marketplace Payments (`LMS_MARKETPLACE`)**: Student → Startify Checkout → 80% Creator (`CREATOR_PAYABLE`) + 20% Startify (`PLATFORM_COMMISSION`).
3. **Business Direct Payments (`BUSINESS_PAYMENT`)**: Customer → Business Owner (`WebsitePaymentConfig` UPI / UPI QR / Business's own Razorpay keys). Zero LMS commission applied.
4. **Refunds & Disputes (`REFUND` / `DISPUTE`)**: Separate refund/dispute records per flow with enrollment revocation and negative-balance adjustments when creator earnings were already settled.

---

## 2. Razorpay Setup (Gateway, Subscriptions & Route)

### A. Razorpay Payment Gateway
1. Create a Razorpay account and generate API keys under **Settings → API Keys**.
2. Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in server environment variables (never expose `RAZORPAY_KEY_SECRET` to client bundles).
3. Configure **Webhooks → Add New Webhook**:
   - **Webhook URL**: `https://<your-domain>/api/webhooks/razorpay`
   - **Secret**: set `RAZORPAY_WEBHOOK_SECRET`
   - **Recommended Events**:
     - `payment.captured`, `payment.failed`
     - `subscription.activated`, `subscription.charged`, `subscription.pending`, `subscription.halted`, `subscription.cancelled`
     - `refund.processed`, `refund.failed`
     - `payment.dispute.created`, `payment.dispute.under_review`, `payment.dispute.won`, `payment.dispute.lost`, `payment.dispute.closed`
     - `transfer.processed`, `transfer.settled`, `transfer.failed`, `transfer.reversed`
     - `account.activated`, `account.under_review`, `account.suspended`, `account.rejected`

### B. Razorpay Subscriptions
1. Create Plans in Razorpay Dashboard for Starter (`₹999/mo`, `₹9990/yr`), Growth (`₹2499/mo`, `₹24990/yr`), and Scale (`₹5999/mo`, `₹59990/yr`).
2. Populate `RAZORPAY_PLAN_STARTER_MONTHLY`, `RAZORPAY_PLAN_STARTER_YEARLY`, `RAZORPAY_PLAN_GROWTH_MONTHLY`, `RAZORPAY_PLAN_GROWTH_YEARLY`, `RAZORPAY_PLAN_SCALE_MONTHLY`, `RAZORPAY_PLAN_SCALE_YEARLY`.
3. When plan IDs are not mapped yet, Startify safely falls back to Razorpay Orders checkout and tracks renewal periods and 7-day `PAST_DUE` grace windows locally.

### C. Razorpay Route (Marketplace Split-Settlement & Creator Payouts)
1. Apply for **Razorpay Route** approval on your live Razorpay merchant account.
2. While Route is not approved:
   - Keep `RAZORPAY_ROUTE_ENABLED=false` and `RAZORPAY_ROUTE_APPROVED=false`.
   - Startify clearly displays that live creator bank transfers are disabled, never simulates live bank payouts, and tracks creator earnings accurately in the ledger.
3. Once Razorpay Route is approved:
   - Set `RAZORPAY_ROUTE_ENABLED=true`
   - Set `RAZORPAY_ROUTE_APPROVED=true` (only in live mode when `RAZORPAY_KEY_ID` starts with `rzp_live_`).
   - Creators connect their bank accounts via **Business Dashboard → Settings → Payments & Payouts**.
   - Scheduled reconciliation can call `POST /api/finance/reconcile` with header `Authorization: Bearer <CRON_SECRET>`.

---

## 3. External LMS Video Providers (Zero Startify Video Storage Cost)

Startify stores only course structures, external video references, and encrypted OAuth credentials.

### A. YouTube Data API v3 (Playlist-to-Course Import)
1. In Google Cloud Console, enable **YouTube Data API v3**.
2. Create an API key (restricted to server IP / YouTube Data API v3) and set `YOUTUBE_API_KEY`.
   - Supports **public** and **unlisted** playlists/videos.
3. For **private** playlists, configure Google OAuth 2.0 (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`) with authorized redirect URI:
   - `{NEXT_PUBLIC_APP_URL}/api/lms/video-integrations/oauth/youtube/callback`
   - Required scope: `https://www.googleapis.com/auth/youtube.readonly`.

### B. Google Drive API (OAuth 2.0)
1. Enable **Google Drive API** in Google Cloud Console.
2. Add authorized redirect URI:
   - `{NEXT_PUBLIC_APP_URL}/api/lms/video-integrations/oauth/google_drive/callback`
   - Required scope: `https://www.googleapis.com/auth/drive.readonly`.
3. Creators keep ownership of their Drive files; Startify never auto-publishes private files or copies them to Startify storage.

### C. Vimeo OAuth & API
1. Register an app at [developer.vimeo.com](https://developer.vimeo.com/).
2. Set `VIMEO_CLIENT_ID` and `VIMEO_CLIENT_SECRET`.
3. Add callback URL:
   - `{NEXT_PUBLIC_APP_URL}/api/lms/video-integrations/oauth/vimeo/callback`
4. Scopes requested: `public private video_files`. Unlisted Vimeo privacy hashes (`?h=...`) are preserved automatically.

### D. Dropbox OAuth & API
1. Create an app in the Dropbox App Console with `sharing.read` permission.
2. Set `DROPBOX_CLIENT_ID` and `DROPBOX_CLIENT_SECRET`.
3. Add redirect URI:
   - `{NEXT_PUBLIC_APP_URL}/api/lms/video-integrations/oauth/dropbox/callback`

### E. ImageKit (Creator-Owned Account)
- Platform image uploads (logos/banners/staff avatars) use Startify's `IMAGEKIT_*` env variables.
- **Course Videos**: Creators connect **their own** ImageKit URL Endpoint, Public Key, and Private Key under **Courses (LMS) → External Video Connections**.
- Creator private keys are encrypted with AES-256-GCM (`ENCRYPTION_KEY` / `AUTH_SECRET`) on the server and used solely to sign the creator's own video playback URLs.
