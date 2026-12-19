create table if not exists spark_ai.workspace_platform_controls (
  workspace_key text primary key default 'spark-ai' check (workspace_key = 'spark-ai'),
  emergency_lockdown boolean not null default false,
  chat_enabled_override boolean,
  daily_request_limit integer check (daily_request_limit is null or daily_request_limit >= 0),
  monthly_request_limit integer check (monthly_request_limit is null or monthly_request_limit >= 0),
  monthly_input_token_limit bigint check (monthly_input_token_limit is null or monthly_input_token_limit >= 0),
  monthly_output_token_limit bigint check (monthly_output_token_limit is null or monthly_output_token_limit >= 0),
  updated_by_uid text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists spark_ai.workspace_model_policy (
  workspace_key text primary key default 'spark-ai' check (workspace_key = 'spark-ai'),
  pricing_policy text not null default 'free_only' check (pricing_policy = 'free_only'),
  paid_models_allowed boolean not null default false check (paid_models_allowed = false),
  paid_fallbacks_allowed boolean not null default false check (paid_fallbacks_allowed = false),
  external_execution_enabled boolean not null default false check (external_execution_enabled = false),
  allowed_model_ids text[] not null default '{}'::text[],
  updated_by_uid text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists spark_ai.workspace_provider_connections (
  workspace_key text not null default 'spark-ai' check (workspace_key = 'spark-ai'),
  provider_key text not null check (provider_key ~ '^[a-z0-9][a-z0-9_-]{1,63}$'),
  credential_env_name text not null check (credential_env_name ~ '^[A-Z][A-Z0-9_]{1,127}$'),
  enabled boolean not null default false,
  last_verified_at timestamptz,
  updated_by_uid text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (workspace_key, provider_key)
);

create table if not exists spark_ai.ownership_transfer_requests (
  id uuid primary key default gen_random_uuid(),
  workspace_key text not null default 'spark-ai' check (workspace_key = 'spark-ai'),
  current_owner_uid text not null,
  proposed_owner_uid text,
  proposed_owner_email text not null check (length(proposed_owner_email) between 3 and 320),
  requested_by_uid text not null,
  reason text not null default '' check (length(reason) <= 2000),
  status text not null default 'pending' check (status in ('pending','accepted','declined','cancelled','expired','completed')),
  expires_at timestamptz not null default (now() + interval '7 days'),
  accepted_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (requested_by_uid = current_owner_uid),
  check (proposed_owner_uid is null or proposed_owner_uid <> current_owner_uid)
);

create unique index if not exists ownership_transfer_one_pending_per_workspace
  on spark_ai.ownership_transfer_requests (workspace_key)
  where status = 'pending';

create index if not exists ownership_transfer_requests_created_idx
  on spark_ai.ownership_transfer_requests (created_at desc);

create table if not exists spark_ai.workspace_ownership_history (
  id bigint generated always as identity primary key,
  workspace_key text not null default 'spark-ai' check (workspace_key = 'spark-ai'),
  owner_uid text not null,
  owner_email text not null,
  change_type text not null check (change_type in ('initial','transfer','recovery')),
  transfer_request_id uuid references spark_ai.ownership_transfer_requests(id),
  changed_by_uid text not null,
  notes text not null default '' check (length(notes) <= 2000),
  created_at timestamptz not null default now()
);

create index if not exists workspace_ownership_history_created_idx
  on spark_ai.workspace_ownership_history (created_at desc);

insert into spark_ai.workspace_platform_controls (workspace_key)
values ('spark-ai') on conflict (workspace_key) do nothing;

insert into spark_ai.workspace_model_policy (workspace_key)
values ('spark-ai') on conflict (workspace_key) do nothing;

insert into spark_ai.workspace_provider_connections (workspace_key,provider_key,credential_env_name,enabled)
values ('spark-ai','vercel-ai-gateway','AI_GATEWAY_API_KEY',false)
on conflict (workspace_key,provider_key) do nothing;

insert into spark_ai.workspace_ownership_history (workspace_key,owner_uid,owner_email,change_type,changed_by_uid,notes)
select 'spark-ai',member_uid,email,'initial',member_uid,'Initial Founder ownership baseline recorded during control-centre governance setup.'
from spark_ai.workspace_members
where workspace_key='spark-ai' and role='founder' and status='active'
and not exists (select 1 from spark_ai.workspace_ownership_history where workspace_key='spark-ai');

alter table spark_ai.workspace_platform_controls enable row level security;
alter table spark_ai.workspace_model_policy enable row level security;
alter table spark_ai.workspace_provider_connections enable row level security;
alter table spark_ai.ownership_transfer_requests enable row level security;
alter table spark_ai.workspace_ownership_history enable row level security;

revoke all on spark_ai.workspace_platform_controls from anon, authenticated;
revoke all on spark_ai.workspace_model_policy from anon, authenticated;
revoke all on spark_ai.workspace_provider_connections from anon, authenticated;
revoke all on spark_ai.ownership_transfer_requests from anon, authenticated;
revoke all on spark_ai.workspace_ownership_history from anon, authenticated;

grant all on spark_ai.workspace_platform_controls to service_role;
grant all on spark_ai.workspace_model_policy to service_role;
grant all on spark_ai.workspace_provider_connections to service_role;
grant all on spark_ai.ownership_transfer_requests to service_role;
grant all on spark_ai.workspace_ownership_history to service_role;
grant usage, select on all sequences in schema spark_ai to service_role;