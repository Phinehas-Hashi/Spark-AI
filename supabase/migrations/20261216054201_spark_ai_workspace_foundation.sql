create schema if not exists spark_ai;
revoke all on schema spark_ai from public, anon, authenticated;
grant usage on schema spark_ai to service_role;

create table if not exists spark_ai.conversations (
  id uuid primary key default gen_random_uuid(),
  owner_uid text not null,
  title text not null default 'New conversation' check (char_length(title) between 1 and 120),
  status text not null default 'active' check (status in ('active','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);

create table if not exists spark_ai.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references spark_ai.conversations(id) on delete cascade,
  owner_uid text not null,
  role text not null check (role in ('user','assistant')),
  content text not null check (char_length(content) between 1 and 24000),
  model text,
  created_at timestamptz not null default now()
);

create table if not exists spark_ai.usage_daily (
  owner_uid text not null,
  usage_date date not null default current_date,
  request_count integer not null default 0 check (request_count >= 0),
  input_tokens bigint not null default 0 check (input_tokens >= 0),
  output_tokens bigint not null default 0 check (output_tokens >= 0),
  updated_at timestamptz not null default now(),
  primary key (owner_uid, usage_date)
);

create index if not exists conversations_owner_activity_idx
  on spark_ai.conversations(owner_uid,status,last_message_at desc);
create index if not exists messages_conversation_created_idx
  on spark_ai.messages(conversation_id,created_at asc);
create index if not exists messages_owner_created_idx
  on spark_ai.messages(owner_uid,created_at desc);

alter table spark_ai.conversations enable row level security;
alter table spark_ai.messages enable row level security;
alter table spark_ai.usage_daily enable row level security;

revoke all on all tables in schema spark_ai from public, anon, authenticated;
grant select,insert,update,delete on all tables in schema spark_ai to service_role;
alter default privileges for role postgres in schema spark_ai
  revoke all on tables from public, anon, authenticated;
alter default privileges for role postgres in schema spark_ai
  grant all on tables to service_role;
