create table if not exists spark_ai.shared_knowledge_resources (
  id uuid primary key default gen_random_uuid(),
  workspace_key text not null default 'spark-ai' check (workspace_key = 'spark-ai'),
  title text not null check (char_length(btrim(title)) between 3 and 180),
  summary text not null default '' check (char_length(summary) <= 500),
  category text not null check (category in ('getting_started','account_and_security','models_and_usage','workspace_features','policies_and_safety','troubleshooting','announcements','other')),
  content_markdown text not null check (char_length(btrim(content_markdown)) between 1 and 100000),
  tags text[] not null default '{}' check (cardinality(tags) <= 12),
  status text not null default 'draft' check (status in ('draft','published','archived')),
  created_by text not null,
  updated_by text not null,
  published_by text,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'published' and published_at is not null and published_by is not null) or status <> 'published')
);
create index if not exists shared_knowledge_resources_published_idx
  on spark_ai.shared_knowledge_resources (category, published_at desc)
  where status = 'published';
create index if not exists shared_knowledge_resources_admin_idx
  on spark_ai.shared_knowledge_resources (status, updated_at desc);
alter table spark_ai.shared_knowledge_resources enable row level security;
revoke all on spark_ai.shared_knowledge_resources from public, anon, authenticated;
grant select, insert, update, delete on spark_ai.shared_knowledge_resources to service_role;
