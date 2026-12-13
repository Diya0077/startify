# Startify — Deployment Guide (Vercel + MongoDB Atlas)

## 1. Prerequisites
1. **MongoDB Atlas**: Create an M0/M10 cluster, configure network access (allow Vercel IPs / `0.0.0.0/0` with strong credentials), and copy `MONGODB_URI`.
2. **Vercel Project**: Connect the single GitHub repository to **one** Vercel project (Framework Preset: Next.js, Root Directory: `./`).
3. **Build Settings**:
   - Install Command: `pnpm install`
   - Build Command: `pnpm build`
   - Output Directory: `.next`

## 2. External Service Configuration
- **Razorpay (Test Mode First)**:
  1. Generate `RAZORPAY_KEY_ID` (`rzp_test_...`) and `RAZORPAY_KEY_SECRET` in Razorpay Dashboard -> Settings -> API Keys.
  2. Configure Webhook pointing to `https://<your-domain>/api/webhooks/razorpay` for events `subscription.activated`, `subscription.charged`, `subscription.cancelled`, `payment.captured`, `payment.failed`. Copy secret to `RAZORPAY_WEBHOOK_SECRET`.
- **ImageKit**:
  1. Copy URL Endpoint to `NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT`, Public Key to `IMAGEKIT_PUBLIC_KEY`, and Private Key to `IMAGEKIT_PRIVATE_KEY`.
- **Resend**:
  1. Verify your sending domain and set `RESEND_API_KEY` and `EMAIL_FROM`.
- **Google Gemini**:
  1. Generate an API key in Google AI Studio and set `GOOGLE_GENERATIVE_AI_API_KEY`.
- **Google OAuth (Optional)**:
  1. Add Authorized Redirect URI `https://<your-domain>/api/auth/google/callback` in Google Cloud Console.

## 3. CPU-Friendly Deployment Checks
- Verify landing page (`/`), legal pages, and auth forms prerender cleanly as static HTML where possible.
- Verify `src/proxy.ts` matches only protected routes (`/dashboard/:path*`, `/onboarding/:path*`) so static pages and public assets incur zero proxy CPU.
- Run `pnpm lint`, `pnpm test`, and `pnpm build` locally before pushing or deploying.
