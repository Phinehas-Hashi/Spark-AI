create table if not exists spark_ai.support_tickets (
  id uuid primary key default gen_random_uuid(),
  workspace_key text not null default 'spark-ai' check (workspace_key = 'spark-ai'),
  owner_uid text not null check (char_length(owner_uid) between 1 and 128),
  subject text not null check (char_length(btrim(subject)) between 4 and 140),
  category text not null check (category in ('account','billing','technical','knowledge_base','other')),
  status text not null default 'open' check (status in ('open','in_progress','waiting_on_user','resolved','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);
create table if not exists spark_ai.support_ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references spark_ai.support_tickets(id) on delete cascade,
  owner_uid text not null check (char_length(owner_uid) between 1 and 128),
  author_uid text not null check (char_length(author_uid) between 1 and 128),
  author_role text not null check (author_role in ('member','admin','founder')),
  body text not null check (char_length(btrim(body)) between 1 and 10000),
  is_internal boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists support_tickets_owner_activity_idx
  on spark_ai.support_tickets(workspace_key,owner_uid,updated_at desc);
create index if not exists support_tickets_admin_activity_idx
  on spark_ai.support_tickets(workspace_key,status,updated_at desc);
create index if not exists support_ticket_messages_ticket_created_idx
  on spark_ai.support_ticket_messages(ticket_id,created_at asc);
alter table spark_ai.support_tickets enable row level security;
alter table spark_ai.support_ticket_messages enable row level security;
revoke all on spark_ai.support_tickets,spark_ai.support_ticket_messages from public,anon,authenticated;
grant all on spark_ai.support_tickets,spark_ai.support_ticket_messages to service_role;
