create or replace function spark_ai.update_moderation_report_status(
  p_actor_uid text,
  p_report_id uuid,
  p_status text,
  p_note text
)
returns table (id uuid,status text,updated_at timestamptz,closed_at timestamptz,retention_expires_at timestamptz)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_report spark_ai.moderation_reports%rowtype;
  v_from_status text;
  v_event_type text;
  v_now timestamptz := now();
  v_closed boolean;
  v_retention timestamptz;
begin
  if p_actor_uid is null or char_length(p_actor_uid) < 1 or char_length(p_actor_uid) > 128
    or p_report_id is null
    or p_status not in ('in_review','escalated_to_founder','resolved','dismissed')
    or p_note is null or char_length(btrim(p_note)) < 5 or char_length(p_note) > 2000 then
    raise exception using errcode = '22023', message = 'invalid_moderation_transition';
  end if;
  select * into v_report from spark_ai.moderation_reports r
  where r.workspace_key = 'spark-ai' and r.id = p_report_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'moderation_report_not_found'; end if;
  if v_report.status in ('resolved','dismissed') then
    raise exception using errcode = 'P0001', message = 'moderation_report_closed';
  end if;
  v_from_status := v_report.status;
  v_event_type := case when p_status = 'in_review' then 'review_started' when p_status = 'escalated_to_founder' then 'escalated' else p_status end;
  v_closed := p_status in ('resolved','dismissed');
  v_retention := v_report.retention_expires_at;
  if v_closed then
    v_retention := least(coalesce(v_retention,v_report.created_at+interval '180 days'),v_now+interval '90 days');
  end if;
  update spark_ai.moderation_reports r
  set status=p_status,updated_at=v_now,closed_at=case when v_closed then v_now else null end,retention_expires_at=v_retention
  where r.workspace_key='spark-ai' and r.id=p_report_id returning r.* into v_report;
  insert into spark_ai.moderation_report_events(workspace_key,report_id,actor_uid,actor_role,event_type,from_status,to_status,note)
  values('spark-ai',p_report_id,p_actor_uid,'admin',v_event_type,v_from_status,p_status,btrim(p_note));
  insert into spark_ai.workspace_audit_log(workspace_key,actor_uid,target_uid,action,metadata)
  values('spark-ai',p_actor_uid,v_report.reporter_uid,'moderation_report_status_changed',jsonb_build_object('report_id',p_report_id,'status',p_status));
  return query select v_report.id,v_report.status,v_report.updated_at,v_report.closed_at,v_report.retention_expires_at;
end;
$$;
revoke all on function spark_ai.update_moderation_report_status(text,uuid,text,text) from public, anon, authenticated;
grant execute on function spark_ai.update_moderation_report_status(text,uuid,text,text) to service_role;
