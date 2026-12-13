# Startify — Environment Variables Reference

Copy `.env.example` to `.env.local` for local development or configure in Vercel Project Settings -> Environment Variables.

| Variable | Required | Scope | Description |
| --- | --- | --- | --- |
| `MONGODB_URI` | Yes | Server | MongoDB Atlas connection string |
| `AUTH_SECRET` | Yes | Server | Random 32+ char secret for signing session cookies |
| `NEXT_PUBLIC_APP_URL` | Yes | Public | Canonical app URL (e.g. `https://startify.in` or `http://localhost:3000`) |
| `NEXT_PUBLIC_SITE_URL` | Optional | Public | Metadata base URL (defaults to `NEXT_PUBLIC_APP_URL`) |
| `GOOGLE_CLIENT_ID` | Optional | Server | Google OAuth 2.0 Client ID |
| `GOOGLE_CLIENT_SECRET` | Optional | Server | Google OAuth 2.0 Client Secret |
| `RAZORPAY_KEY_ID` | Optional | Server | Razorpay Key ID (use `rzp_test_*` in dev/staging) |
| `RAZORPAY_KEY_SECRET` | Optional | Server | Razorpay Key Secret (never expose to client) |
| `RAZORPAY_WEBHOOK_SECRET` | Optional | Server | Razorpay Webhook signing secret |
| `RAZORPAY_PLAN_STARTER_MONTHLY` | Optional | Server | Razorpay Plan ID for Starter recurring billing |
| `RAZORPAY_PLAN_GROWTH_MONTHLY` | Optional | Server | Razorpay Plan ID for Growth recurring billing |
| `RAZORPAY_PLAN_SCALE_MONTHLY` | Optional | Server | Razorpay Plan ID for Scale recurring billing |
| `IMAGEKIT_PUBLIC_KEY` | Optional | Server | ImageKit Public Key (passed cleanly in signed auth response) |
| `IMAGEKIT_PRIVATE_KEY` | Optional | Server | ImageKit Private Key (never exposed to browser) |
| `NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT` | Optional | Public | ImageKit delivery URL endpoint (`https://ik.imagekit.io/<id>`) |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Optional | Server | Google Gemini API Key used by `@ai-sdk/google` |
| `GMAIL_USER` | Optional | Server | Gmail address for Nodemailer SMTP (`smtp.gmail.com`) |
| `GMAIL_APP_PASSWORD` | Optional | Server | Gmail 16-char App Password for OTP, Invoice & Contact emails |
| `ADMIN_CONTACT_EMAIL` | Optional | Server | Inbox where `/contact` messages are delivered (defaults to `GMAIL_USER`) |
| `ADMIN_EMAILS` | Optional | Server | Comma-separated emails granted access to `/admin` |
| `RESEND_API_KEY` | Optional | Server | Resend API key fallback for transactional emails |
| `EMAIL_FROM` | Optional | Server | Sender address (e.g. `Startify <noreply@startify.in>`) |
| `CRON_SECRET` | Optional | Server | Bearer secret for external cron triggers |

> **Security Rule**: Never prefix secret keys with `NEXT_PUBLIC_`. Never commit `.env` or `.env.local`.
