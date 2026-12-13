# Startify — Known Issues & Environment Gaps

1. **External Credentials Not Provisioned in Local Environment**:
   - `MONGODB_URI`, `RAZORPAY_*`, `IMAGEKIT_*`, `GOOGLE_GENERATIVE_AI_API_KEY`, `RESEND_API_KEY`, and `GOOGLE_CLIENT_*` are not set in `.env.local` in this workspace.
   - All integrations are implemented with safe test-mode fallbacks and clear setup validation errors when keys are absent, and are tested against `mongodb-memory-server` and signature/unit tests.
2. **Pre-existing ESLint Warnings in `.github/modernize`**:
   - `.github/modernize/.runtime/agent-hooks/guardModernizeDelegation.mjs` emits 4 unused-variable warnings (outside `src/`, preserved untouched).
3. **`next-auth` v4 Package in `package.json`**:
   - Installed in initial template; unused by our custom `jose` + Mongoose Session implementation to ensure Next.js 16 + React 19 compatibility and DB session revocation.
