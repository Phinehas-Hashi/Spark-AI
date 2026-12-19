create extension if not exists vector with schema extensions;

alter table spark_ai.knowledge_chunks
  add column if not exists embedding extensions.vector(384),
  add column if not exists embedding_model text,
  add column if not exists embedded_at timestamptz;

create index if not exists knowledge_chunks_embedding_hnsw_idx
  on spark_ai.knowledge_chunks
  using hnsw (embedding extensions.vector_cosine_ops)
  where embedding is not null;

create or replace function spark_ai.hybrid_search_knowledge_chunks(
  p_owner_uid text,
  p_query text,
  p_embedding extensions.vector(384),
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
  with keyword_matches as (
    select
      c.id as chunk_id,
      row_number() over (
        order by pg_catalog.ts_rank_cd(
          c.search_vector,
          pg_catalog.websearch_to_tsquery('english', p_query)
        ) desc,
        c.chunk_index asc
      ) as position
    from spark_ai.knowledge_chunks c
    join spark_ai.knowledge_documents d
      on d.id = c.document_id
     and d.owner_uid = p_owner_uid
     and d.status = 'ready'
    where c.owner_uid = p_owner_uid
      and c.search_vector @@ pg_catalog.websearch_to_tsquery('english', p_query)
    order by pg_catalog.ts_rank_cd(
      c.search_vector,
      pg_catalog.websearch_to_tsquery('english', p_query)
    ) desc
    limit greatest(1, least(coalesce(p_limit, 8), 20))
  ),
  semantic_matches as (
    select
      c.id as chunk_id,
      row_number() over (
        order by c.embedding OPERATOR(extensions.<=>) p_embedding,
        c.chunk_index asc
      ) as position
    from spark_ai.knowledge_chunks c
    join spark_ai.knowledge_documents d
      on d.id = c.document_id
     and d.owner_uid = p_owner_uid
     and d.status = 'ready'
    where c.owner_uid = p_owner_uid
      and c.embedding is not null
    order by c.embedding OPERATOR(extensions.<=>) p_embedding
    limit greatest(1, least(coalesce(p_limit, 8), 20))
  ),
  fused as (
    select chunk_id, sum(score)::real as fused_rank
    from (
      select chunk_id, 1.0 / (60 + position) as score from keyword_matches
      union all
      select chunk_id, 1.0 / (60 + position) as score from semantic_matches
    ) candidates
    group by chunk_id
  )
  select
    c.id,
    d.id,
    d.title,
    d.original_filename,
    c.content,
    c.page_number,
    c.section_title,
    c.chunk_index,
    fused.fused_rank
  from fused
  join spark_ai.knowledge_chunks c on c.id = fused.chunk_id
  join spark_ai.knowledge_documents d
    on d.id = c.document_id
   and d.owner_uid = p_owner_uid
   and d.status = 'ready'
  where c.owner_uid = p_owner_uid
  order by fused.fused_rank desc, c.chunk_index asc
  limit greatest(1, least(coalesce(p_limit, 8), 20));
$$;

revoke all on function spark_ai.hybrid_search_knowledge_chunks(text, text, extensions.vector, integer)
  from public, anon, authenticated;
grant execute on function spark_ai.hybrid_search_knowledge_chunks(text, text, extensions.vector, integer)
  to service_role;
