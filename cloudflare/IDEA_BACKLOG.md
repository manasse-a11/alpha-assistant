# Alpha product ideas — research synthesis

This is an original product backlog informed by the five JARVIS repositories supplied by the owner. It is not a code port or a promise that integrations already work.

## Implemented foundations on the Cloudflare branch

- **Source research — basic implementation:** Alpha can fetch one public HTTPS HTML page, reject local/direct-IP destinations and unsafe redirects, summarize the extracted text, and save the source and brief to private research history. Multi-source search and richer citations remain future work.
- **Activity timeline — basic implementation:** The Activity tab shows actual chat, research, document-analysis and voice-transcription runs, outcomes, durations, and recorded event summaries. It does not claim that autonomous background agents are running.
- **Voice — basic implementation:** Users can explicitly record or select audio for Whisper transcription. Raw audio is not stored in D1. Always-on wake listening and background speech are not supported.
- **Image understanding — basic implementation:** Selected images and screenshots can be analyzed with Moondream; raw image bytes are not stored in D1.
- **Mission reminders — basic implementation:** A five-minute Cloudflare Cron Trigger writes due reminders into the private notification inbox. The open app polls that inbox every 60 seconds; push delivery remains unavailable.
- **Document analysis — basic implementation:** Text and selected image documents can be analyzed, saved, searched and converted into missions.

## High-value ideas for Alpha

### 1. Command palette
A keyboard- and touch-friendly universal action panel. Search conversations, create a mission, open a document, find a memory, or start a voice session from one place.
- Desktop: `Ctrl/Cmd + K`, centered panel, 560px wide, max-height 70vh.
- Mobile: full-width bottom sheet with 16px side gutters and 80vh max-height.
- Illustration: small 32px cyan command glyph at the left of each action; no large hero image.

### 2. Activity timeline — basic version implemented
A chronological stream for agent work and user-approved actions.
- Statuses: queued, working, needs approval, completed, paused, failed.
- Desktop: 300px right rail only when the user opens it; never squeeze the conversation by default.
- Mobile: dedicated full-screen Activity tab or drawer.
- Each event card: 12px status dot, 11px timestamp, 13px title, optional 12px detail; newest event enters with a 180ms fade/slide.
- Show real task state only; never animate fake progress.

### 3. Voice companion — transcription implemented; richer companion remains future work
Build on the wake-phrase and TTS ideas, but privacy-first:
- Microphone is off until the user explicitly enables it.
- Persistent, visible listening state with a 44px stop target.
- A short audio-session indicator shows whether Alpha is listening, processing, or speaking.
- No audio retention by default; make any future storage opt-in.
- On Android, explain browser microphone permission and foreground limitations.

### 4. Skills marketplace / capability shelf
Turn the skills catalogue into cards that show purpose, permission scope, availability on Cloudflare Free, and whether a skill has side effects.
- Desktop: 3-column grid; cards 280–340px wide and 170–210px high.
- Tablet: 2 columns; mobile: 1 column.
- Top-left: 28px line icon; top-right: availability label.
- Bottom: permission summary and an explicit Enable button.
- A skill that is metadata-only must be labelled “Planned”, not “Ready”.

### 5. Mission board
An optional visual view of tasks, separate from the compact list.
- Desktop: three columns (Next, In progress, Done), each 300–360px wide.
- Mobile: horizontal swipe between columns or stacked sections, with no tiny drag handles.
- Task card: 12px priority marker, 14px title, 11px project/time metadata, 36px action target.
- Do not add random rotations or red-string people connections; this is a personal productivity tool.

### 6. Document evidence view
For a report, show a compact outline with key points, action items, open questions and source excerpts when available.
- Desktop: 2-column layout; document outline 280px, report content flexible.
- Mobile: single column, outline collapsible.
- Use a 48px document glyph, not stock photos.
- Every AI-generated inference should be visually distinguished from extracted source text.

### 7. Device capability centre
A truthful view of supported browser APIs and permissions (microphone, notifications, installability, screen sharing).
- Desktop: 2-column capability cards; mobile: 1 column.
- Each card uses a 40px icon, 13px title and a clear Connected / Permission needed / Not supported state.
- Do not claim access to CPU, RAM, battery health, private files or other OS telemetry from a normal browser unless a real supported integration exists.

### 8. Daily utilities
Start with tools that can work without paid external APIs: safe arithmetic, date/time calculations, time-zone conversion using browser/runtime data, text formatting, and personal note capture.
- Each tool should have a deterministic local fallback.
- Weather, live news and calendar sync should be marked as integrations and only enabled when a real source is configured.

### 9. Approval ledger
Every external or consequential action gets a readable record: proposed action, reason, permissions requested, user decision, timestamp and outcome.
- Desktop: table or timeline with filters.
- Mobile: stacked cards.
- Use amber for waiting approval, green for confirmed completion, red for failed/rejected, and neutral gray for historical entries.

### 10. Role-aware sharing (later)
If Alpha ever supports family or team workspaces, introduce Owner, Trusted Member and Viewer roles. Keep private personal memory separate from shared workspace data. Never add an admin role merely for appearance.

## Explicit non-goals
- No covert recording, face recognition, identity dossiers, people tracking or social-profile scraping.
- No automatic emails, purchases, file deletion or external actions without user approval.
- No paid API as a required dependency for core chat, tasks, memory, notes or local utilities.
- No decorative status lights that report a service as online when it is not configured.

## Delivery order
1. Finish the Cloudflare D1 setup, build verification, and end-to-end tests.
2. Add multi-source research and reliable source citations.
3. Add local deterministic utilities and a command palette.
4. Expand the activity timeline with user-approved action outcomes and richer filters.
5. Complete the approval ledger and safe tool contracts before enabling side-effecting agents.
6. Add optional integrations only if the free-tier budget and user approval allow them.
