create table if not exists spark_ai.user_memory_settings (
  owner_uid text primary key,
  memory_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists spark_ai.user_memory_items (
  id uuid primary key default gen_random_uuid(),
  owner_uid text not null,
  title text not null,
  category text not null default 'other',
  content text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_memory_items_title_length check (char_length(title) between 1 and 80),
  constraint user_memory_items_content_length check (char_length(content) between 1 and 2000),
  constraint user_memory_items_category check (category in ('learning','projects','tools','preferences','work','other'))
);

create index if not exists user_memory_items_owner_updated_idx
  on spark_ai.user_memory_items (owner_uid, updated_at desc);

alter table spark_ai.user_memory_settings enable row level security;
alter table spark_ai.user_memory_items enable row level security;

revoke all on table spark_ai.user_memory_settings from public, anon, authenticated;
revoke all on table spark_ai.user_memory_items from public, anon, authenticated;
grant select, insert, update, delete on table spark_ai.user_memory_settings to service_role;
grant select, insert, update, delete on table spark_ai.user_memory_items to service_role;
