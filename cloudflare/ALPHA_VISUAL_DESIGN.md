# Alpha visual design system — v1

Alpha borrows interaction patterns, not another project's identity or code. The interface remains a calm, futuristic personal command centre: midnight navy, cyan signal light, electric blue, Manrope and DM Mono.

## Design goals
- Make the assistant feel alive without turning every surface into a glowing neon effect.
- Keep conversation as the primary experience; other capabilities are organized into focused workspaces.
- Use original CSS/SVG-style geometry and gradients instead of heavy image downloads, so the interface stays quick and free to host.
- Prioritize mobile usability; this project is used on Android as well as desktop.
- Show truthful capability states. A visual indicator must never imply an integration is active when its backend is not connected.

## Core palette and typography
| Token | Value | Usage |
|---|---|---|
| Background | `#050b13` | Main canvas |
| Panel | `#091a2a` | Cards and workspace |
| Raised panel | `#0d2235` | Interactive surfaces |
| Text | `#dcecf7` | Primary copy |
| Muted | `#7894aa` | Supporting copy |
| Cyan | `#45d8ff` | Primary signal and focus |
| Blue | `#168cff` | Secondary signal |
| Border | `rgba(77,166,220,.19)` | Quiet separators |
| Success | `#70e5bd` | Confirmed/ready |
| Warning | `#f2bd68` | Pending/attention |
| Error | `#ff7b86` | Failed/blocked |

Manrope is used for interface and body text; DM Mono is reserved for technical labels, timestamps, and status readouts. Body copy should remain at least 14px on mobile; metadata may be 10–12px.

## Desktop composition (1440 × 900 reference)
- Left navigation rail: **248px** fixed; logo tile **40 × 40px**, navigation row **44px** high.
- Main workspace: remaining width, with **32–48px** horizontal padding and a **1180px** maximum content width.
- Top bar: **64px** high, with breadcrumb on the left and account/install actions on the right.
- Conversation header: title block at left; Alpha core illustration at right, **112 × 112px** with a **160px** soft halo. Keep the title column to roughly **65%** of the available row.
- Conversation history: centered reading column, **760px** max width. Assistant/user message cards use **44px** avatar tiles; line-height **1.65**.
- Composer: centered, **760px** max width, minimum **112px** high; tools left, send action right. It should remain visually distinct from the history without becoming a floating obstruction.
- Bottom status / toast overlays: reserve no permanent screen height; use a small toast at bottom-right with a safe viewport margin.

## Mobile composition (360–430px reference)
- Hide the desktop rail; use a bottom dock **68px** high plus safe-area inset.
- Workspace padding: **16px** left/right; top bar **56px** high.
- Alpha core: **76 × 76px**; title and illustration stack vertically when width is below 520px.
- Message content uses the full available width; avatar **34 × 34px**.
- Composer remains in normal layout flow above the dock, with touch targets at least **44 × 44px**.
- Forms and cards become one column; no horizontal scrolling.
- Respect `prefers-reduced-motion`; disable ambient drift and large pulsing animations where requested.

## Illustration and graphic placement
1. **Alpha Core (primary brand illustration):** right side of the conversation header on desktop, 112px circle, 160px halo; on mobile center it below the heading at 76px with a 112px halo. Build from layered CSS rings and a central alpha glyph, not a remote bitmap.
2. **Mission Orbit (secondary illustration):** left side of the mission overview card, 104 × 104px desktop and 72 × 72px mobile. Use two thin orbital rings, one cyan node, and the alpha glyph. It is decorative; hide from assistive technology.
3. **Document Upload Mark:** centered in the upload drop zone, 48 × 48px icon container; do not use a large stock illustration. Add a subtle grid-paper texture with CSS.
4. **Empty states:** small 52–64px geometric illustration above a short sentence, not a full-screen hero. Avoid repeating the Alpha Core in every section.
5. **Background field:** low-opacity 58px technical grid and three diffuse radial glows. Keep contrast behind text low; no particle animation on reduced-motion devices.
6. **Login artwork:** a 240px radial core glow behind the card on desktop; 150px on mobile. Login card max-width **440px**, internal padding **32px** desktop / **22px** mobile.

## Motion language
- Core breathing: 5–7 seconds, low amplitude (scale 1–1.035); thinking state rotates a thin ring, not the whole page.
- Cards: hover lift 2–3px, 160ms ease; no random card rotations in the productivity UI.
- New content: fade/translate 8px over 180–240ms.
- Buttons: 120–160ms state transitions and visible focus ring.
- Avoid infinite animation on text, large parallax, flashing lights, or sound by default.

## Component sizing
| Component | Desktop | Mobile |
|---|---:|---:|
| Sidebar | 248px | Hidden |
| Top bar | 64px | 56px |
| Content max width | 1180px | 100% |
| Chat reading width | 760px | 100% |
| Message avatar | 44px | 34px |
| Alpha Core | 112px | 76px |
| Mission Orbit | 104px | 72px |
| Login card | max 440px | 100% minus 32px |
| Touch target | 40px minimum | 44px minimum |

## Product ideas adapted from the referenced projects
- A compact activity timeline for future agent runs, with explicit states: queued, running, waiting for approval, completed, and failed.
- Voice wake mode remains opt-in with a visible listening indicator, a clear stop control, and no background recording by default.
- A modular skill registry: each skill declares permissions, inputs, outputs, and whether it can run on the free Cloudflare configuration.
- A device capability panel that lists actual browser permissions and connected features; never show simulated hardware telemetry as real.
- Optional role-based workspace permissions if Alpha later supports trusted collaborators. Personal account remains the default.
- An approval ledger showing what Alpha proposed, what the user approved, and the resulting outcome.
- Graceful fallbacks for unavailable providers, with a clear explanation instead of a fake success state.

## Reference inspiration and originality
- [affaan-m/JARVIS](https://github.com/affaan-m/JARVIS): dense mission-centre layout, status timeline, component handoff discipline and staged animation.
- [llm-guy/jarvis](https://github.com/llm-guy/jarvis): wake-word, voice loop and explicit tool calling.
- [hectorg2211/jarvis](https://github.com/hectorg2211/jarvis): configurable sound activation and spoken welcome concept.
- [code-a2z/jarvis](https://github.com/code-a2z/jarvis): role-aware capabilities and automation categories.
- [Gladiator07/JARVIS](https://github.com/Gladiator07/JARVIS): modular daily utilities such as notes, calculations, weather, calendar and web search.

Do not copy their code, visual assets, logos, or proprietary services. Do not adopt face-identification/people-surveillance features from unrelated JARVIS concepts. Alpha is a user-controlled personal assistant.

## Accessibility and performance
- Use semantic headings, labels, keyboard focus, and aria labels for decorative controls.
- Maintain WCAG AA contrast for text and controls.
- No mandatory external image assets. If an illustration is later added, use optimized SVG/WebP, provide alt text when informative, and lazy-load non-critical media.
- Keep animations transform/opacity-based; avoid layout-thrashing animation.
- Test at 360px, 390px, 768px, 1024px and 1440px.


## Research and activity page illustrations

- **Research Orb:** a 156 × 156px radial orbital glow, positioned 30px from the content's right edge and 28px from the top on desktop. On mobile use 92 × 92px, 10px from the right and 44px from the top. It is a low-contrast CSS illustration behind the research heading, never behind form text.
- **Activity Radar:** a 156 × 156px glow plus a 104 × 104px dashed inner orbit, aligned to the top-right of the Activity page (30px/28px offsets). On mobile reduce these to 92 × 92px and 58 × 58px, with 10px/44px and 28px/62px offsets respectively.
- **Activity Run Icon:** 38 × 38px desktop and 34 × 34px mobile, aligned to the left of each activity row. Keep the status label at the top-right on desktop; stack it below the agent name on narrow screens.
- **Research History Row:** minimum 52px tall with a 14px vertical content inset; source title truncates to one line and timestamp stays muted.
- All of these are CSS-only decorations; no stock art, external image dependency, fake live telemetry, or decorative motion that obscures the research content.
