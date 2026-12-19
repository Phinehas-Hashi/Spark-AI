create schema if not exists spark_ai;
revoke all on schema spark_ai from public, anon, authenticated;
grant usage on schema spark_ai to anon, authenticated, service_role;

create table if not exists spark_ai.knowledge_documents (
  id uuid primary key default gen_random_uuid(),
  owner_uid text not null,
  title text not null check (char_length(title) between 1 and 180),
  original_filename text not null check (char_length(original_filename) between 1 and 255),
  storage_bucket text not null default 'spark-ai-knowledge',
  storage_path text not null unique,
  mime_type text not null check (mime_type in (
    'application/pdf',
    'text/plain',
    'text/markdown',
    'text/csv',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  )),
  file_size_bytes bigint not null check (file_size_bytes > 0 and file_size_bytes <= 20971520),
  checksum_sha256 text,
  status text not null default 'uploaded' check (status in ('uploaded','processing','ready','failed','deleting')),
  extracted_characters integer not null default 0 check (extracted_characters >= 0),
  chunk_count integer not null default 0 check (chunk_count >= 0),
  error_code text,
  error_message text,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  retention_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  processed_at timestamptz
);

create table if not exists spark_ai.knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references spark_ai.knowledge_documents(id) on delete cascade,
  owner_uid text not null,
  chunk_index integer not null check (chunk_index >= 0),
  content text not null check (char_length(content) between 1 and 12000),
  page_number integer check (page_number is null or page_number > 0),
  section_title text,
  token_count integer check (token_count is null or token_count >= 0),
  source_metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(source_metadata) = 'object'),
  search_vector tsvector generated always as (to_tsvector('english', content)) stored,
  created_at timestamptz not null default now(),
  unique(document_id, chunk_index)
);

create index if not exists knowledge_documents_owner_created_idx
  on spark_ai.knowledge_documents(owner_uid, created_at desc);
create index if not exists knowledge_documents_owner_status_idx
  on spark_ai.knowledge_documents(owner_uid, status);
create index if not exists knowledge_chunks_owner_doc_idx
  on spark_ai.knowledge_chunks(owner_uid, document_id, chunk_index);
create index if not exists knowledge_chunks_search_idx
  on spark_ai.knowledge_chunks using gin(search_vector);

alter table spark_ai.knowledge_documents enable row level security;
alter table spark_ai.knowledge_chunks enable row level security;

revoke all on spark_ai.knowledge_documents, spark_ai.knowledge_chunks from public, anon, authenticated;
grant select, insert, update, delete on spark_ai.knowledge_documents, spark_ai.knowledge_chunks to service_role;

create or replace function spark_ai.search_knowledge_chunks(
  p_owner_uid text,
  p_query text,
  p_limit integer default 8
)
returns table (
  chunk_id uuid,
  document_id uuid,
  document_title text,
  original_filename text,
  content text,
  page_number integer,
  section_title text,
  chunk_index integer,
  rank real
)
language sql
stable
set search_path = ''
as $$
  select
    c.id,
    d.id,
    d.title,
    d.original_filename,
    c.content,
    c.page_number,
    c.section_title,
    c.chunk_index,
    ts_rank_cd(c.search_vector, websearch_to_tsquery('english', p_query)) as rank
  from spark_ai.knowledge_chunks c
  join spark_ai.knowledge_documents d on d.id = c.document_id
  where c.owner_uid = p_owner_uid
    and d.owner_uid = p_owner_uid
    and d.status = 'ready'
    and c.search_vector @@ websearch_to_tsquery('english', p_query)
  order by rank desc, c.chunk_index asc
  limit greatest(1, least(coalesce(p_limit, 8), 20));
$$;

revoke all on function spark_ai.search_knowledge_chunks(text, text, integer) from public, anon, authenticated;
grant execute on function spark_ai.search_knowledge_chunks(text, text, integer) to service_role;

alter default privileges for role postgres in schema spark_ai
  revoke all on tables from public, anon, authenticated;
alter default privileges for role postgres in schema spark_ai
  grant all on tables to service_role;
