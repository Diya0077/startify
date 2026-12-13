# Startify — Performance & Vercel Active CPU Audit

## 1. CPU & Serverless Optimization Architecture

1. **Static Marketing, Legal & Auth Entry Pages**:
   - Verified via `next build` output: `/`, `/privacy-policy`, `/terms`, `/refund-policy`, `/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password`, `/verify-email`, `/onboarding`, `/accept-invite`, `/robots.txt`, `/sitemap.xml`, `/manifest.webmanifest` are prerendered as static HTML (`○`).
2. **Targeted `src/proxy.ts` Matcher**:
   - `proxy.ts` runs strictly on `/dashboard/:path*`, `/onboarding/:path*`, and `/accept-invite/:path*` using Edge-compatible `jose` verification, incurring zero proxy CPU on `/`, `/site/*`, `/api/*`, or static assets.
3. **Database Connection Reuse & Query Discipline**:
   - `src/server/db/mongoose.ts` caches the Mongoose connection on `globalThis.__mongooseCache` (`maxPoolSize: 10`, `minPoolSize: 1`, `serverSelectionTimeoutMS: 5000`).
   - Read-only queries use `.lean()`, field `.select()`, and pagination (`limit <= 50` or `<= 100`).
4. **Zero Server-Side Binary Image Processing**:
   - `MediaUploader` uploads images directly from the browser to `upload.imagekit.io` using short-lived server-generated HMAC auth parameters (`/api/media/auth`).
5. **On-Demand AI Execution**:
   - Google Gemini (`@ai-sdk/google`) is only called when a user explicitly submits on `/dashboard/growth` (`POST /api/ai/generate`), never during page load.
6. **Cached Public Microsites**:
   - `/site/[slug]` sets `export const revalidate = 300;` and triggers `revalidatePath('/site/' + slug)` on edit/publish/unpublish.

## 2. Build & Verification Observations

- **TypeScript (`pnpm typecheck`)**: Passed with 0 errors.
- **ESLint (`pnpm lint`)**: Passed with 0 errors (11 pre-existing warnings in `.github/modernize` and `src/components/landing/*` / `ui/*`).
- **Vitest (`pnpm test`)**: 3 test files, 7 tests passed in 9.65s against `mongodb-memory-server`.
- **Next.js Production Build (`pnpm build`)**: Compiled in 5.9s, TypeScript finished in 11.0s, generated 67/67 static assets in 934ms.
