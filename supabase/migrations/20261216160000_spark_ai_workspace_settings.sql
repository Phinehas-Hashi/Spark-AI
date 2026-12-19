create table if not exists spark_ai.workspace_settings (
  owner_uid text primary key,
  workspace_name text not null default 'Spark AI Workspace' check (char_length(workspace_name) between 1 and 80),
  theme text not null default 'dark' check (theme in ('dark')),
  default_model text not null default 'nvidia/nemotron-3.5-lightning-free',
  notifications jsonb not null default '{"securityAlerts":true,"usageAlerts":true,"productUpdates":false}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table spark_ai.workspace_settings enable row level security;
revoke all on spark_ai.workspace_settings from public, anon, authenticated;
grant select, insert, update, delete on spark_ai.workspace_settings to service_role;
