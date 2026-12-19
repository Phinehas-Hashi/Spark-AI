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

create or replace function spark_ai.enforce_saved_items_limit()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, spark_ai
as $$
declare
  item_count integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(new.owner_uid, 0));
  select count(*) into item_count
  from spark_ai.saved_items
  where owner_uid = new.owner_uid;
  if item_count >= 100 then
    raise exception using errcode = '23514', message = 'Saved items limit reached (100 per account).';
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_saved_items_limit_before_insert on spark_ai.saved_items;
create trigger enforce_saved_items_limit_before_insert
before insert on spark_ai.saved_items
for each row execute function spark_ai.enforce_saved_items_limit();
