-- Spark AI semantic retrieval foundation.
-- Embeddings are generated in the user's browser; no hosted embedding API is called.

create extension if not exists vector with schema extensions;

alter table spark_ai.knowledge_chunks
  add column if not exists embedding extensions.vector(384),
  add column if not exists embedding_model text;

create index if not exists knowledge_chunks_embedding_hnsw_idx
  on spark_ai.knowledge_chunks
  using hnsw (embedding extensions.vector_cosine_ops)
  where embedding is not null;

create or replace function spark_ai.search_knowledge_chunks_hybrid(
  p_owner_uid text,
  p_query text,
  p_query_embedding extensions.vector(384),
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
  rank real,
  match_type text
)
language sql
stable
set search_path = ''
as $$
  with keyword_matches as (
    select
      c.id,
      row_number() over (
        order by ts_rank_cd(c.search_vector, websearch_to_tsquery('english', p_query)) desc,
                 c.chunk_index asc
      ) as result_rank
    from spark_ai.knowledge_chunks c
    join spark_ai.knowledge_documents d on d.id = c.document_id
    where c.owner_uid = p_owner_uid
      and d.owner_uid = p_owner_uid
      and d.status = 'ready'
      and c.search_vector @@ websearch_to_tsquery('english', p_query)
    limit least(greatest(coalesce(p_limit, 8), 1), 20) * 4
  ),
  semantic_matches as (
    select
      c.id,
      row_number() over (
        order by c.embedding OPERATOR(extensions.<=>) p_query_embedding asc
      ) as result_rank
    from spark_ai.knowledge_chunks c
    join spark_ai.knowledge_documents d on d.id = c.document_id
    where c.owner_uid = p_owner_uid
      and d.owner_uid = p_owner_uid
      and d.status = 'ready'
      and c.embedding is not null
    order by c.embedding OPERATOR(extensions.<=>) p_query_embedding asc
    limit least(greatest(coalesce(p_limit, 8), 1), 20) * 4
  ),
  fused as (
    select
      coalesce(k.id, s.id) as id,
      coalesce(1.0 / (60 + k.result_rank), 0.0)
        + coalesce(1.0 / (60 + s.result_rank), 0.0) as score,
      case
        when k.id is not null and s.id is not null then 'hybrid'
        when s.id is not null then 'semantic'
        else 'keyword'
      end as match_type
    from keyword_matches k
    full outer join semantic_matches s on s.id = k.id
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
    f.score::real,
    f.match_type
  from fused f
  join spark_ai.knowledge_chunks c on c.id = f.id
  join spark_ai.knowledge_documents d on d.id = c.document_id
  where c.owner_uid = p_owner_uid
    and d.owner_uid = p_owner_uid
    and d.status = 'ready'
  order by f.score desc, c.chunk_index asc
  limit least(greatest(coalesce(p_limit, 8), 1), 20);
$$;

revoke all on function spark_ai.search_knowledge_chunks_hybrid(text, text, extensions.vector, integer)
  from public, anon, authenticated;
grant execute on function spark_ai.search_knowledge_chunks_hybrid(text, text, extensions.vector, integer)
  to service_role;
