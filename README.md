# Alpha — Cloudflare migration

This branch is the Cloudflare-first version of Alpha. The original AppDeploy source remains preserved on `main`.

## Status

- First-party React frontend and Cloudflare Worker API.
- Private first-account email/password sign-in.
- D1-backed chat history, missions, memories, documents, notifications, approvals and research history.
- Workers AI for chat, image understanding and audio transcription.
- Public HTTPS single-page research with source-grounded summaries.
- Agent activity history and per-run event summaries.
- Mission reminders delivered to the in-app inbox by a five-minute Cron Trigger.
- Responsive Alpha visual system and CSS illustrations.

**Deployment status:** Cloudflare dashboard access and the live `workers.dev` hostname are not available to this repository check, so the public deployment and its runtime health have not been independently verified. The Worker configuration names the service `alpha-assistant` and contains a D1 database ID. Existing AppDeploy user accounts and data have not been imported. Push notifications, multi-source search, password recovery and autonomous scheduled agents are not yet available.

## Free-only policy

Use Cloudflare Free services only. No paid AI provider, automatic paid fallback, or paid overage should be configured. Workers AI requests can fail when the daily free allocation is exhausted.

## Setup

See [Cloudflare migration guide](cloudflare/README.md) for ordered D1 migrations, local commands, free-tier policy, testing and deployment prerequisites.

