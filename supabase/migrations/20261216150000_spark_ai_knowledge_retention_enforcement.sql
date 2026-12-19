-- Enforce expiry for private Spark AI Knowledge Base documents.
-- This migration is scoped to the isolated Spark AI Supabase project.

create extension if not exists pg_cron;
create extension if not exists pg_net;

create table if not exists spark_ai.knowledge_retention_audit (
  id bigint generated always as identity primary key,
  document_id uuid not null,
  owner_uid text not null,
  storage_bucket text not null,
  storage_path text not null,
  attempted_at timestamptz not null default now(),
  outcome text not null check (outcome in ('deleted', 'failed')),
  error_message text
);

create index if not exists knowledge_retention_audit_document_attempt_idx
  on spark_ai.knowledge_retention_audit (document_id, attempted_at desc);

create table if not exists spark_ai.retention_worker_config (
  singleton boolean primary key default true check (singleton),
  token_hash text not null check (token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);

revoke all on spark_ai.knowledge_retention_audit, spark_ai.retention_worker_config
  from public, anon, authenticated;
grant select, insert on spark_ai.knowledge_retention_audit to service_role;
grant select, insert, update, delete on spark_ai.retention_worker_config to service_role;

-- Generate a one-time worker token inside Postgres. Only its SHA-256 hash is
-- readable by the worker; the raw value is kept in Vault for the cron request.
do $$
declare
  worker_token text;
begin
  if not exists (select 1 from spark_ai.retention_worker_config where singleton = true) then
    worker_token := encode(extensions.gen_random_bytes(32), 'hex');
    insert into spark_ai.retention_worker_config (singleton, token_hash)
      values (true, encode(extensions.digest(worker_token, 'sha256'), 'hex'));
    perform vault.create_secret(worker_token, 'spark_ai_retention_worker_token');
  end if;
end
$$;

select vault.create_secret(
  'https://xwvkyawaxsogvszfhioc.supabase.co',
  'spark_ai_project_url'
);

-- Run daily at 01:30 UTC (04:30 East Africa Time).
select cron.schedule(
  'spark-ai-knowledge-retention-daily',
  '30 1 * * *',
  $job$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'spark_ai_project_url')
        || '/functions/v1/spark-ai-retention',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-spark-ai-retention-token', (select decrypted_secret from vault.decrypted_secrets where name = 'spark_ai_retention_worker_token')
      ),
      body := jsonb_build_object('source', 'pg_cron'),
      timeout_milliseconds := 15000
    );
  $job$
);
