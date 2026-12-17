create or replace function spark_ai.clear_verification_evidence(
  p_actor_uid text,
  p_request_id uuid,
  p_evidence_id uuid,
  p_attested boolean
)
returns table (id uuid,scan_status text,scanned_at timestamptz)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_evidence spark_ai.verification_evidence%rowtype;
  v_now timestamptz := now();
begin
  if p_actor_uid is null or char_length(p_actor_uid)<1 or char_length(p_actor_uid)>128
    or p_request_id is null or p_evidence_id is null or p_attested is not true then
    raise exception using errcode='22023',message='invalid_verification_scan_attestation';
  end if;
  select * into v_evidence from spark_ai.verification_evidence e
    where e.workspace_key='spark-ai' and e.request_id=p_request_id and e.id=p_evidence_id
    for update;
  if not found then raise exception using errcode='P0002',message='verification_evidence_not_found'; end if;
  if v_evidence.scan_status='rejected' then raise exception using errcode='P0001',message='verification_evidence_rejected'; end if;
  if v_evidence.scan_status='cleared' then
    return query select v_evidence.id,v_evidence.scan_status,v_evidence.scanned_at;
    return;
  end if;
  update spark_ai.verification_evidence e
    set scan_status='cleared',scanned_by=p_actor_uid,scanned_at=v_now,scan_method='manual_external'
    where e.workspace_key='spark-ai' and e.request_id=p_request_id and e.id=p_evidence_id
    returning e.* into v_evidence;
  insert into spark_ai.workspace_audit_log(workspace_key,actor_uid,target_uid,action,metadata)
  values('spark-ai',p_actor_uid,v_evidence.owner_uid,'verification_evidence_manual_scan_attested',
    jsonb_build_object('request_id',p_request_id,'evidence_id',p_evidence_id,'scan_method','manual_external'));
  return query select v_evidence.id,v_evidence.scan_status,v_evidence.scanned_at;
end;
$$;
revoke all on function spark_ai.clear_verification_evidence(text,uuid,uuid,boolean) from public, anon, authenticated;
grant execute on function spark_ai.clear_verification_evidence(text,uuid,uuid,boolean) to service_role;
