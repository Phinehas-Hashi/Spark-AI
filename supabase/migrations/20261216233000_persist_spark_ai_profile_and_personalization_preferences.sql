create table if not exists spark_ai.user_preferences(
 owner_uid text primary key,
 display_name text not null default '',
 response_style text not null default 'balanced' check(response_style in ('concise','balanced','detailed')),
 tone text not null default 'professional' check(tone in ('professional','friendly')),
 language text not null default 'auto' check(language in ('auto','en')),
 density text not null default 'comfortable' check(density in ('comfortable','compact')),
 updated_at timestamptz not null default now()
);
alter table spark_ai.user_preferences enable row level security;
revoke all on table spark_ai.user_preferences from public,anon,authenticated;
grant all on table spark_ai.user_preferences to service_role;
