alter table spark_ai.moderation_reports
  add column if not exists retention_expires_at timestamptz;
update spark_ai.moderation_reports
  set retention_expires_at = case when closed_at is not null
    then least(created_at + interval '180 days', closed_at + interval '90 days')
    else created_at + interval '180 days' end
  where retention_expires_at is null;
create index if not exists moderation_reports_retention_idx
  on spark_ai.moderation_reports(retention_expires_at)
  where retention_expires_at is not null;

create or replace function spark_ai.create_moderation_report(
  p_reporter_uid text,
  p_category text,
  p_source_type text,
  p_source_label text,
  p_excerpt text,
  p_description text
)
returns table (
  id uuid,
  category text,
  source_type text,
  source_label text,
  description text,
  status text,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_count bigint;
  v_report spark_ai.moderation_reports%rowtype;
begin
  if p_reporter_uid is null or char_length(p_reporter_uid) < 1 or char_length(p_reporter_uid) > 128 then
    raise exception 'invalid_reporter';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_reporter_uid, 0));
  select count(*) into v_count
  from spark_ai.moderation_reports as r
  where r.workspace_key = 'spark-ai'
    and r.reporter_uid = p_reporter_uid
    and r.created_at >= now() - interval '24 hours';
  if v_count >= 5 then
    raise exception using errcode = 'P0001', message = 'moderation_rate_limit';
  end if;
  insert into spark_ai.moderation_reports (
    workspace_key, reporter_uid, category, source_type, source_label,
    reported_excerpt, description, retention_expires_at
  ) values (
    'spark-ai', p_reporter_uid, p_category, p_source_type,
    nullif(p_source_label, ''), nullif(p_excerpt, ''), p_description,
    now() + interval '180 days'
  ) returning * into v_report;
  insert into spark_ai.moderation_report_events (
    workspace_key, report_id, actor_uid, actor_role, event_type, to_status
  ) values (
    'spark-ai', v_report.id, p_reporter_uid, 'member', 'submitted', 'submitted'
  );
  return query select v_report.id, v_report.category, v_report.source_type,
    v_report.source_label, v_report.description, v_report.status,
    v_report.created_at, v_report.updated_at;
end;
$$;
revoke all on function spark_ai.create_moderation_report(text,text,text,text,text,text) from public, anon, authenticated;
grant execute on function spark_ai.create_moderation_report(text,text,text,text,text,text) to service_role;
