# Alpha × OpenJarvis — feature and architecture blueprint

This document translates the public ideas in OpenJarvis into Alpha's own product and implementation plan. It is an adaptation of product concepts and architecture patterns, not a copy of OpenJarvis source code.

Reference: https://github.com/open-jarvis/OpenJarvis
OpenJarvis is published under Apache-2.0. Alpha should keep its own identity, implementation, and licensing review.

## Non-negotiable product identity

- Product name: Alpha.
- Preserve the existing Alpha layout, visual language, typography, motion, and iconography.
- Do not replace Alpha's palette with OpenJarvis branding.
- Keep the dark, technical interface and current ambient background effects.
- Do not claim a feature is available until its end-to-end path is implemented and tested.

## Existing Alpha palette — preserve

Extracted from the original `src/index.css`:

| Token | Existing value |
| --- | --- |
| Background | `#050b13` |
| Panel | `#091a2a` |
| Primary text | `#dcecf7` |
| Muted text | `#7894aa` |
| Cyan accent | `#45d8ff` |
| Blue accent | `#168cff` |
| Border | `rgba(77, 166, 220, .19)` |

Retain the existing gradients, cyan/blue glow, Manrope and DM Mono typography, and spacing unless a usability fix requires a change. New UI components must use these tokens.

## Product capabilities to build

### 1. Agent workspace and orchestrator
A central orchestrator classifies the request, selects a suitable agent, chooses approved tools, and returns a clear answer with an action/result trail. The user can see which agent is working and which tools it used. Ask permission before external side effects.

Initial agent modes:
- **Alpha Chat** — fast, general conversation.
- **Deep Research** — multi-step web and document research with source citations.
- **Mission Agent** — create, update, prioritize, and complete tasks.
- **Document Analyst** — extract, summarize, compare, and turn uploaded files into action items.
- **Memory Curator** — search, save, organize, and remove user-approved memories.
- **Monitor** — user-defined scheduled checks with explicit frequency and stop controls.
- **Morning Briefing** — a configurable digest; email/calendar/news integrations must be separately connected and permissioned.
- **Code Assistant** — explain and review code first; any execution must use a tightly sandboxed environment, never unrestricted shell access.

### 2. Shared tool registry
Agents use one registry of typed tools rather than hard-coded integrations. Each tool declares:
- name, purpose, input schema, output schema;
- read-only versus side-effecting behavior;
- permission level and confirmation requirement;
- timeout, retry policy, and free-tier/resource limits.

Start with internal Alpha tools: chat, tasks, memory, documents, research, preferences, approvals, and notifications. Add external integrations only after explicit user connection.

### 3. Skills catalog
Build a browsable, searchable skills catalog. A skill is an instruction package with metadata, required tools, input/output expectations, and safety constraints. Support the Agent Skills open standard for compatibility. Do not auto-install or execute arbitrary community skills. Require review, explicit installation, and permission scoping.

### 4. Long-term memory
Separate:
- profile memory (stable preferences and context);
- episodic memory (user-approved events and decisions);
- project memory (per-project facts and progress);
- task memory (open commitments and reminders).

Support semantic/keyword retrieval, recency-aware ranking, user controls to inspect/edit/delete, and context compression for long conversations. Never store secrets or sensitive information by default. Memory must be opt-in/controllable and transparent.

### 5. Scheduled and continuous work
Provide user-created schedules for briefings, reminders, and monitors. Every schedule needs a clear owner, cadence, next-run time, pause/delete controls, execution history, and failure notices. Use Cloudflare Cron/D1 within Free quotas; avoid busy polling. Continuous monitoring should be implemented as bounded scheduled checks, not an always-running process.

### 6. Deep research
Implement multi-step research:
1. clarify the research objective and constraints when needed;
2. search multiple credible sources;
3. open and extract relevant pages;
4. compare evidence and identify disagreements;
5. produce a structured report with inline citations;
6. preserve a research history and source list.

Never invent sources or imply that a source supports a claim when it does not.

### 7. ReAct-style tool loop
Use a bounded observe → plan → tool → observe cycle for tasks requiring tools. Set maximum steps, timeouts, and a resource budget. Show concise progress and final results; do not expose hidden chain-of-thought. Stop and ask before irreversible or external actions.

### 8. Learning and evaluation loop
Record opt-in execution traces with:
- task category and selected agent/tool;
- latency and resource usage;
- tool success/failure;
- user feedback and correction signals;
- citation and factuality checks where applicable.

Use these traces to improve routing, prompts, and skills. Do not silently train on private conversations or claim the model has trained itself. Provide a setting to disable trace retention and delete traces.

### 9. Efficiency and cost awareness
Track request counts, AI usage, latency, and failure rates. Route simple requests to the lightest available model; use stronger reasoning only when needed. Display quota/availability warnings. Cloudflare Free quota exhaustion must fail gracefully and never trigger paid usage or an upgrade.

### 10. Privacy-first operation
OpenJarvis emphasizes local-first personal AI. Alpha's current target is a Cloudflare-hosted app, so it cannot honestly promise fully local inference. Implement privacy-first controls now: minimal retention, user-owned export/delete, protected sessions, no secret logging, and local browser caching only where safe. Treat optional on-device inference as a future enhancement if a practical Android/browser runtime becomes available.

## Cloudflare implementation mapping

- Static React/Vite UI: Cloudflare Worker Static Assets.
- API and orchestrator: Cloudflare Worker.
- Durable user data: D1 with per-user ownership checks and indexes.
- Model inference: Workers AI free-eligible models only, with explicit daily quota handling.
- Schedules: Cron Triggers plus D1 schedule records and bounded work batches.
- Research: server-side search/opening with citation records and timeouts.
- Skills: reviewed metadata and instruction files; no arbitrary code execution.
- Observability: structured, privacy-minimized event records.

## Delivery order

### Phase 0 — migration foundation
- Remove all `@appdeploy/client` and `@appdeploy/sdk` dependencies.
- Implement first-party session auth and same-origin API client.
- Connect D1 and apply the schema.
- Add tests for auth isolation and core CRUD.
- Preserve existing Alpha UI and PWA behavior.

### Phase 1 — core personal assistant
- Chat/history, user profile, memory CRUD/search, tasks, notifications.
- Orchestrator with simple chat and mission/task routing.
- Usage/error handling and explicit quota messaging.

### Phase 2 — research and documents
- Multi-hop research with citations.
- Document upload, parsing, analysis, searchable document library.
- Preferences and approval queue.

### Phase 3 — agent system
- Agent registry and routing.
- Bounded tool loop.
- Skills catalog with review/install controls.
- Scheduled monitor and morning briefing framework.

### Phase 4 — evaluation and refinement
- Opt-in traces and feedback.
- Benchmarks for accuracy, latency, tool success, and resource use.
- Routing/skill improvements backed by measured results.

## Acceptance criteria

- No AppDeploy SDK imports remain in production code.
- No user can read or mutate another user's records.
- Every user-facing feature has working API, UI, loading/error/empty states, and tests.
- External side effects require confirmation and are auditable.
- Free-tier limits never cause an automatic charge.
- Alpha's original palette and identity remain intact.
- The deployed app is tested on Android Chrome and as an installed PWA.
