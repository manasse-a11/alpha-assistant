# Alpha — Cloudflare migration

This branch preserves the original AppDeploy source and starts the Cloudflare migration.

## Current state

- Original application files are preserved on `main`.
- This branch contains the first Cloudflare Worker, D1 schema, and Workers configuration.
- Worker endpoints currently include health check, email/password registration and login, logout/session restore, chat history, and AI chat.
- The original React app still imports `@appdeploy/client`; it is **not yet Cloudflare-ready**.
- Most original API routes are not migrated yet: tasks, memories, documents, notifications, preferences, approvals, research, voice transcription, and push notifications.
- The D1 database ID in `wrangler.jsonc` is intentionally a placeholder.
- No production deployment has been made.

## Next engineering work

1. Replace the AppDeploy frontend client with a same-origin fetch client and a first-party sign-in/sign-up UI.
2. Migrate every route used by `src/App.tsx` to D1 and Workers.
3. Implement document analysis and research safely; add voice/image support only where a free, supported service is available.
4. Add input validation, rate limits, CSRF protection for cookie-authenticated mutations, and security tests.
5. Create a D1 database, apply `cloudflare/schema.sql`, and set its ID in `wrangler.jsonc`.
6. Run a production build and test all user journeys before connecting the production Cloudflare deployment.

## Free-tier policy

Use Cloudflare Free services only. Do not configure paid Workers, paid AI, or automatic paid overages. Free quotas can temporarily stop requests when exhausted; the app must report that clearly rather than charge or silently upgrade.

## Data migration warning

The D1 schema is new and empty. Existing user data remains in the original AppDeploy service until a supported export/import path is established. Do not delete the original app or its data during migration.
