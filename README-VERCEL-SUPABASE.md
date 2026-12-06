# Alpha — Vercel + Supabase migration

This is a separate migration branch. It leaves \`main\` and \`cloudflare-migration\` untouched.

## Architecture
- React + Vite frontend on Vercel.
- Vercel Node.js API function reuses Alpha's existing API routes.
- Supabase Postgres stores users, sessions, chats, memories, missions, documents, notifications, approvals, research and agent activity.
- Gemini API handles text, image and audio requests. There is no automatic paid fallback.
- Alpha's dark navy / cyan visual system is retained.

## Free-tier conditions
- Vercel Hobby is free for personal, non-commercial use only. See https://vercel.com/docs/plans/hobby
- Supabase Free includes a 500 MB database and 5 GB egress; inactive projects pause after one week. See https://supabase.com/pricing
- Gemini free quota depends on model, account and region. When the quota is exhausted, AI features will return an error rather than switch to a paid service.
- No custom domain is included; use the Vercel-provided \`*.vercel.app\` address.
- Do not upgrade or add a payment method for this migration.

## Setup
1. Create a Supabase Free project at https://supabase.com/dashboard
2. Open **SQL Editor**, paste \`supabase/schema.sql\`, and run it once.
3. In **Project Settings → Database**, copy the Postgres connection string using the Supabase Session Pooler (choose the port and mode shown in the dashboard). Keep its password private.
4. Create a Gemini API key at https://aistudio.google.com/app/apikey. Confirm that the selected model's free quota is available to your account and region.
5. Import \`manasse-a11/alpha-assistant\` into Vercel at https://vercel.com/new.
   - Production Branch: \`vercel-supabase-migration\`
   - Framework: Vite
   - Build command: \`npm run build\`
   - Output directory: \`dist\`
6. Add server-only Environment Variables for Production and Preview:
   - \`SUPABASE_DB_URL\`: Supabase Postgres connection string
   - \`GEMINI_API_KEY\`: Google AI Studio key
   - Optional \`GEMINI_MODEL\`: \`gemini-2.5-flash\`
7. Deploy. Test \`/api/health\`, then create the first Alpha account. Registration is first-account-only; save the credentials securely.

## Important
- Never prefix secrets with \`VITE_\`; that would expose them to the browser.
- Existing AppDeploy/Cloudflare accounts, conversations and memories are not automatically imported. This starts a fresh database. Keep the old project and D1 database until migration is verified.
- Password recovery is not implemented.
- Mission reminders are created when the app polls its inbox while open. This is not a background push service.
- Autonomous scheduled agents and browser push notifications are not implemented.
- The database adapter is intentionally server-side. Review deployment logs and test sign-in, chat, tasks, memories, documents and research before relying on it.
