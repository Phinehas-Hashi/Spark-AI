-- Spark AI Studio and Agents foundation.
-- Server-only data model: no browser role receives table privileges.
create table if not exists spark_ai.workflow_definitions (
 id uuid primary key default gen_random_uuid(), owner_uid text not null,
 name text not null check(char_length(name) between 1 and 120),
 description text not null default '' check(char_length(description)<=2000),
 version integer not null default 1 check(version>0),
 status text not null default 'draft' check(status in ('draft','published','archived')),
 definition jsonb not null default '{"version":1,"steps":[]}'::jsonb
  check(jsonb_typeof(definition)='object' and octet_length(definition::text)<=100000),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists spark_ai.agent_profiles (
 id uuid primary key default gen_random_uuid(), owner_uid text not null,
 name text not null check(char_length(name) between 1 and 120),
 description text not null default '' check(char_length(description)<=2000),
 instructions text not null default '' check(char_length(instructions)<=12000),
 workflow_id uuid references spark_ai.workflow_definitions(id) on delete set null,
 status text not null default 'draft' check(status in ('draft','active','archived')),
 settings jsonb not null default '{}'::jsonb check(jsonb_typeof(settings)='object' and octet_length(settings::text)<=20000),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists spark_ai.tool_definitions (
 id uuid primary key default gen_random_uuid(), owner_uid text,
 slug text not null check(slug ~ '^[a-z][a-z0-9_-]{1,63}$'),
 name text not null check(char_length(name) between 1 and 100),
 description text not null default '' check(char_length(description)<=1000),
 input_schema jsonb not null default '{"type":"object","properties":{},"additionalProperties":false}'::jsonb
  check(jsonb_typeof(input_schema)='object' and octet_length(input_schema::text)<=12000),
 permission_scopes text[] not null default '{}', enabled boolean not null default false,
 requires_approval boolean not null default true,
 execution_kind text not null default 'manual' check(execution_kind in ('manual','internal','connector','sandbox')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(owner_uid,slug)
);
create table if not exists spark_ai.agent_runs (
 id uuid primary key default gen_random_uuid(), owner_uid text not null,
 agent_id uuid references spark_ai.agent_profiles(id) on delete set null,
 workflow_id uuid references spark_ai.workflow_definitions(id) on delete set null,
 status text not null default 'queued' check(status in ('queued','running','waiting_approval','succeeded','failed','cancelled')),
 input jsonb not null default '{}'::jsonb check(jsonb_typeof(input)='object' and octet_length(input::text)<=30000),
 output jsonb check(output is null or (jsonb_typeof(output) in ('object','array') and octet_length(output::text)<=50000)),
 error_code text, started_at timestamptz, finished_at timestamptz, cancel_requested_at timestamptz,
 created_at timestamptz not null default now()
);
create table if not exists spark_ai.approval_requests (
 id uuid primary key default gen_random_uuid(), owner_uid text not null,
 run_id uuid not null references spark_ai.agent_runs(id) on delete cascade,
 tool_slug text not null, requested_scope text[] not null default '{}',
 input_summary jsonb not null default '{}'::jsonb check(jsonb_typeof(input_summary)='object' and octet_length(input_summary::text)<=12000),
 status text not null default 'pending' check(status in ('pending','approved','denied','expired','cancelled')),
 decision_note text not null default '' check(char_length(decision_note)<=1000),
 decided_at timestamptz, expires_at timestamptz not null default now()+interval '30 minutes',
 created_at timestamptz not null default now()
);
create table if not exists spark_ai.execution_events (
 id uuid primary key default gen_random_uuid(), owner_uid text not null,
 run_id uuid not null references spark_ai.agent_runs(id) on delete cascade,
 event_type text not null check(event_type in ('created','started','step_started','step_completed','approval_requested','approval_decided','cancel_requested','completed','failed')),
 message text not null default '' check(char_length(message)<=2000),
 metadata jsonb not null default '{}'::jsonb check(jsonb_typeof(metadata)='object' and octet_length(metadata::text)<=8000),
 created_at timestamptz not null default now()
);
create table if not exists spark_ai.evaluation_cases (
 id uuid primary key default gen_random_uuid(), owner_uid text not null,
 name text not null check(char_length(name) between 1 and 120),
 input jsonb not null default '{}'::jsonb check(jsonb_typeof(input)='object' and octet_length(input::text)<=20000),
 expected jsonb not null default '{}'::jsonb check(jsonb_typeof(expected)='object' and octet_length(expected::text)<=20000),
 criteria jsonb not null default '{}'::jsonb check(jsonb_typeof(criteria)='object' and octet_length(criteria::text)<=12000),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists spark_ai.evaluation_runs (
 id uuid primary key default gen_random_uuid(), owner_uid text not null,
 agent_id uuid references spark_ai.agent_profiles(id) on delete set null,
 status text not null default 'queued' check(status in ('queued','running','completed','failed','cancelled')),
 summary jsonb not null default '{}'::jsonb check(jsonb_typeof(summary)='object' and octet_length(summary::text)<=20000),
 created_at timestamptz not null default now(), finished_at timestamptz
);
create table if not exists spark_ai.evaluation_results (
 id uuid primary key default gen_random_uuid(), owner_uid text not null,
 evaluation_run_id uuid not null references spark_ai.evaluation_runs(id) on delete cascade,
 case_id uuid references spark_ai.evaluation_cases(id) on delete set null,
 passed boolean, score numeric(5,2) check(score is null or score between 0 and 100),
 actual jsonb not null default '{}'::jsonb check(jsonb_typeof(actual)='object' and octet_length(actual::text)<=20000),
 notes text not null default '' check(char_length(notes)<=2000), created_at timestamptz not null default now()
);
create index if not exists workflow_definitions_owner_updated_idx on spark_ai.workflow_definitions(owner_uid,updated_at desc);
create index if not exists agent_profiles_owner_updated_idx on spark_ai.agent_profiles(owner_uid,updated_at desc);
create index if not exists agent_runs_owner_created_idx on spark_ai.agent_runs(owner_uid,created_at desc);
create index if not exists agent_runs_owner_status_idx on spark_ai.agent_runs(owner_uid,status,created_at desc);
create index if not exists approval_requests_owner_status_idx on spark_ai.approval_requests(owner_uid,status,created_at desc);
create index if not exists execution_events_run_created_idx on spark_ai.execution_events(run_id,created_at);
create index if not exists evaluation_cases_owner_updated_idx on spark_ai.evaluation_cases(owner_uid,updated_at desc);
create index if not exists evaluation_runs_owner_created_idx on spark_ai.evaluation_runs(owner_uid,created_at desc);
create index if not exists evaluation_results_run_idx on spark_ai.evaluation_results(evaluation_run_id,created_at);
alter table spark_ai.workflow_definitions enable row level security;
alter table spark_ai.agent_profiles enable row level security;
alter table spark_ai.tool_definitions enable row level security;
alter table spark_ai.agent_runs enable row level security;
alter table spark_ai.approval_requests enable row level security;
alter table spark_ai.execution_events enable row level security;
alter table spark_ai.evaluation_cases enable row level security;
alter table spark_ai.evaluation_runs enable row level security;
alter table spark_ai.evaluation_results enable row level security;
revoke all on spark_ai.workflow_definitions,spark_ai.agent_profiles,spark_ai.tool_definitions,spark_ai.agent_runs,spark_ai.approval_requests,spark_ai.execution_events,spark_ai.evaluation_cases,spark_ai.evaluation_runs,spark_ai.evaluation_results from public,anon,authenticated;
grant select,insert,update,delete on spark_ai.workflow_definitions,spark_ai.agent_profiles,spark_ai.tool_definitions,spark_ai.agent_runs,spark_ai.approval_requests,spark_ai.execution_events,spark_ai.evaluation_cases,spark_ai.evaluation_runs,spark_ai.evaluation_results to service_role;
