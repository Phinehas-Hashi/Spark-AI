create table if not exists spark_ai.saved_items (
  id uuid primary key default gen_random_uuid(),
  owner_uid text not null,
  conversation_id uuid references spark_ai.conversations(id) on delete set null,
  title text not null,
  content text not null,
  model text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint saved_items_title_length check (char_length(title) between 1 and 120),
  constraint saved_items_content_length check (char_length(content) between 1 and 12000)
);

create index if not exists saved_items_owner_created_idx
  on spark_ai.saved_items (owner_uid, created_at desc);

alter table spark_ai.saved_items enable row level security;
revoke all on table spark_ai.saved_items from public, anon, authenticated;
grant select, insert, update, delete on table spark_ai.saved_items to service_role;
