-- Alpha Postgres schema for Supabase. Timestamps remain Unix milliseconds.
create table if not exists public.users (
 id text primary key, email text not null unique, name text, password_hash text, created_at bigint not null
);
create table if not exists public.sessions (
 id_hash text primary key, user_id text not null references public.users(id) on delete cascade,
 expires_at bigint not null, created_at bigint not null
);
create index if not exists sessions_user_id_idx on public.sessions(user_id);
create index if not exists sessions_expires_at_idx on public.sessions(expires_at);
create table if not exists public.chat_messages (
 id text primary key, user_id text not null references public.users(id) on delete cascade,
 role text not null check(role in ('user','assistant')), content text not null, created_at bigint not null
);
create index if not exists chat_user_created_idx on public.chat_messages(user_id,created_at);
create table if not exists public.memories (
 id text primary key, user_id text not null references public.users(id) on delete cascade,
 content text not null, category text not null default 'general', created_at bigint not null
);
create index if not exists memories_user_created_idx on public.memories(user_id,created_at);
create table if not exists public.tasks (
 id text primary key, user_id text not null references public.users(id) on delete cascade,
 title text not null, done integer not null default 0, priority text not null default 'normal',
 project text, remind_at bigint, created_at bigint not null, updated_at bigint
);
create index if not exists tasks_user_created_idx on public.tasks(user_id,created_at);
create table if not exists public.documents (
 id text primary key, user_id text not null references public.users(id) on delete cascade,
 filename text not null, source_type text, extracted_text text, report_json text not null, created_at bigint not null
);
create index if not exists documents_user_created_idx on public.documents(user_id,created_at);
create table if not exists public.notifications (
 id text primary key, user_id text not null references public.users(id) on delete cascade,
 title text not null, body text not null, created_at bigint not null, read_at bigint
);
create index if not exists notifications_user_created_idx on public.notifications(user_id,created_at);
create table if not exists public.preferences (
 id text primary key, user_id text not null references public.users(id) on delete cascade,
 content text not null, rationale text not null default '', status text not null default 'pending',
 created_at bigint not null, decision_at bigint
);
create table if not exists public.approvals (
 id text primary key, user_id text not null references public.users(id) on delete cascade,
 title text not null, details text not null default '', status text not null default 'pending',
 created_at bigint not null, decision_at bigint
);
create table if not exists public.research_runs (
 id text primary key, user_id text not null references public.users(id) on delete cascade,
 query text not null, result_json text not null, created_at bigint not null
);
create table if not exists public.agent_runs (
 id text primary key, user_id text not null references public.users(id) on delete cascade,
 agent_id text not null, status text not null check(status in ('started','succeeded','failed','cancelled')),
 started_at bigint not null, finished_at bigint, duration_ms bigint, model_id text,
 input_chars integer not null default 0, output_chars integer not null default 0,
 tool_count integer not null default 0, error_code text, user_rating integer check(user_rating between 1 and 5),
 trace_opt_in integer not null default 0
);
create index if not exists agent_runs_user_time_idx on public.agent_runs(user_id,started_at);
create index if not exists agent_runs_agent_status_idx on public.agent_runs(agent_id,status);
create table if not exists public.agent_schedules (
 id text primary key, user_id text not null references public.users(id) on delete cascade,
 agent_id text not null, title text not null, schedule_kind text not null check(schedule_kind in ('once','daily','weekly')),
 schedule_config_json text not null, next_run_at bigint not null, last_run_at bigint,
 is_paused integer not null default 0, created_at bigint not null
);
create index if not exists agent_schedules_due_idx on public.agent_schedules(is_paused,next_run_at);
create table if not exists public.agent_run_events (
 id text primary key, run_id text not null references public.agent_runs(id) on delete cascade,
 event_type text not null, tool_name text, duration_ms bigint, success integer, safe_summary text, created_at bigint not null
);
create index if not exists agent_run_events_run_idx on public.agent_run_events(run_id,created_at);
create table if not exists public.installed_skills (
 id text primary key, user_id text not null references public.users(id) on delete cascade,
 skill_id text not null, version integer not null default 1, enabled integer not null default 1,
 approved_at bigint not null, unique(user_id,skill_id)
);
create index if not exists installed_skills_user_idx on public.installed_skills(user_id,enabled);
create table if not exists public.auth_attempts (
 id text primary key, email text not null, ip_hash text not null, created_at bigint not null
);
create index if not exists auth_attempts_email_time_idx on public.auth_attempts(email,created_at);
create index if not exists auth_attempts_ip_time_idx on public.auth_attempts(ip_hash,created_at);

-- Do not expose the Postgres connection string in browser code. The API uses
-- a private server-side connection and Alpha's existing HttpOnly session cookie.

-- The browser must not access these tables through the Supabase Data API.
-- The Vercel server uses a private Postgres connection as the project owner.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter table public.users enable row level security;
alter table public.sessions enable row level security;
alter table public.chat_messages enable row level security;
alter table public.memories enable row level security;
alter table public.tasks enable row level security;
alter table public.documents enable row level security;
alter table public.notifications enable row level security;
alter table public.preferences enable row level security;
alter table public.approvals enable row level security;
alter table public.research_runs enable row level security;
alter table public.agent_runs enable row level security;
alter table public.agent_schedules enable row level security;
alter table public.agent_run_events enable row level security;
alter table public.installed_skills enable row level security;
alter table public.auth_attempts enable row level security;

-- Permit Google-authenticated users to have no local password.
alter table public.users alter column password_hash drop not null;
