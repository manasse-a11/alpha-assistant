# Alpha — Cloudflare migration

This branch preserves the original AppDeploy source and starts the Cloudflare migration, with an OpenJarvis-inspired agent architecture adapted to Alpha.

## Current state

- Original application files are preserved on `main`; this migration branch removes the obsolete AppDeploy-only backend so it cannot be mistaken for a live dependency.
- This branch contains the first Cloudflare Worker, D1 schema, and Workers configuration.
- Worker endpoints currently include health check, private first-account email/password registration, rate-limited login, logout/session restore, chat history, text and image chat, Whisper audio transcription, and user-scoped task, memory, document-analysis, notification-inbox, learning-preference, and approval APIs.
- An initial agent registry now classifies chat requests into Alpha Chat, Deep Research, Mission Agent, Document Analyst, Memory Curator, Monitor, Morning Briefing, and Code Assistant.
- A reviewed starter skills catalog and D1 tables for agent runs, schedules, run events, and approved skills have been added.
- The OpenJarvis adaptation blueprint maps its main ideas into Alpha's own product and phased delivery plan.
- Additional inspiration from five owner-selected JARVIS repositories has been translated into an original product backlog and a responsive visual design handoff: `cloudflare/IDEA_BACKLOG.md` and `cloudflare/ALPHA_VISUAL_DESIGN.md`.
- Alpha's original colours are retained: background `#050b13`, panel `#091a2a`, text `#dcecf7`, cyan `#45d8ff`, blue `#168cff`, and border `rgba(77, 166, 220, .19)`. The stylesheet has been rebuilt into a complete responsive system with CSS-drawn Alpha Core and Mission Orbit illustrations, documented at exact desktop/mobile sizes.
- The React app now uses a first-party same-origin fetch client; its AppDeploy client dependency has been removed from the frontend source.
- The agent registry currently selects an agent and provides its instruction profile. The corresponding tools, schedules, skills execution, and full multi-step agent loop are not yet connected.
- The React app now has first-party email/password registration and login, and connects chat, tasks, memories, text/image document analysis, image Q&A, voice transcription, notifications, learning suggestions, approvals, source-grounded webpage research, research history, and agent activity to the Worker API. Task reminders are processed by a Cloudflare Cron Trigger every five minutes and appear in the private inbox; while Alpha is open, the inbox checks for new notifications every 60 seconds. Tasks support list/create/update/complete/delete; memories support list/search/create/delete; text and image documents support analyze/list and converting action items into tasks; selected images are analyzed with Moondream and audio is transcribed with Whisper; notifications support list/mark-read; learning suggestions and approval requests support review decisions.
- Public HTTPS webpage research is now implemented with redirect revalidation, local/private IP rejection, HTML-only fetching, a 1.5 MB response cap, a 12-second timeout, and explicit untrusted-source instructions. Research summaries and source URLs are saved to the signed-in user's D1 history. Agent activity records chat, research, document-analysis, and voice-transcription runs, duration, outcomes, bounded tool counts, and per-run event summaries. Per-account rate limits protect the shared free AI allowance. Push delivery and scheduled agent execution remain unavailable; reminders are delivered to the in-app inbox rather than as push alerts. Voice transcription and image understanding use Cloudflare Workers AI; raw image/audio files are not written to the Alpha D1 database.
- Registration is restricted to the first account until an owner-managed invitation flow exists. Failed sign-ins are rate-limited using a hash of the request IP; raw IP addresses are not stored. Password recovery is not yet implemented, so keep the first account credentials safe. The D1 database ID is configured in `wrangler.jsonc`; confirm that it refers to the intended Cloudflare account before deployment.
- The repository does not expose Cloudflare dashboard deployment status or the account's `workers.dev` subdomain. A deployment reported in the dashboard must still be checked through its exact URL and `/api/health` before runtime can be declared healthy.

## Next engineering work

1. Add web search across multiple sources and extract more robust article content while preserving the existing URL safety boundary.
2. Add stronger CSRF protection, password-reset and account-recovery policy, and security tests before production.
3. Implement tool contracts, user approvals, bounded agent loops, skills review/install controls, and scheduled agent execution.
4. Improve research with multi-source search, source metadata, and source-grounded evaluation.
5. Add further input validation, abuse monitoring, and regression tests for cookie-authenticated mutations.
6. Confirm that the configured D1 database belongs to the same Cloudflare account used for this Worker and that the ordered migrations in `cloudflare/migrations/` (`0001_initial.sql`, `0002_agents_and_skills.sql`, and `0003_auth_attempt_limits.sql`) are recorded as applied. `cloudflare/schema.sql` is the consolidated schema reference.
7. Confirm the Worker is enabled, its `workers.dev` route is enabled, and its deployed build uses this branch's `wrangler.jsonc`. Then test `/api/health` and authenticated user journeys.

## Local development and D1 setup

1. Install the project dependencies with `npm install`.
2. Confirm the existing D1 database named `alpha-db` is in the Cloudflare account used for deployment and that the ID in `wrangler.jsonc` matches it. Do not create a duplicate database unnecessarily.
3. Confirm the ordered migrations have been applied to that database. Only run `npm run db:apply:remote` after confirming Wrangler is authenticated to the correct Cloudflare account.
5. Run `npm run check` to type-check the frontend and build it; use `npm run dev:worker` for local Worker development.
6. Deploy only after the production D1 migrations and Worker bindings are verified: `npm run deploy:worker`.

The D1 migration directory applies `0001_initial.sql`, `0002_agents_and_skills.sql`, and `0003_auth_attempt_limits.sql` in order. The deploy script is provided for later use; no deployment has been triggered from this branch. The manual test matrix in `tests/tests.json` has been revised to distinguish supported workflows from unavailable integrations.

## Workers AI models and free quota

- Text chat and document structuring: `@cf/zai-org/glm-4.7-flash`.
- Image questions and visual document reading: `@cf/moondream/moondream3.1-9B-A2B`.
- Speech-to-text: `@cf/openai/whisper`.
- These routes use the existing `AI` binding. Alpha does not route to a paid provider when a model is unavailable.
- Cloudflare documents a Free Workers AI allocation of 10,000 Neurons per day. On the Free plan, requests can fail after that allowance is exhausted until it resets; the project must not upgrade itself or silently switch to paid billing.
- Raw image and audio bytes are sent to the selected Workers AI model for processing and are not inserted into Alpha's D1 database. Chat text and the resulting assistant response are stored as part of conversation history.

## Free-tier policy

Use Cloudflare Free services only. Do not configure paid Workers, paid AI, or automatic paid overages. Free quotas can temporarily stop requests when exhausted; the app must report that clearly rather than charge or silently upgrade.

## Data migration warning

The D1 schema is new and empty. Existing AppDeploy accounts, passwords, conversations, memories, and other data have not been imported. Users will need to create a new Alpha account on the Cloudflare version unless a supported export/import path is established. Do not delete the original app or its data during migration.
