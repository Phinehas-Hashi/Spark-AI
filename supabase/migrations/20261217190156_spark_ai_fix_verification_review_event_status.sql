create or replace function spark_ai.review_verification_request_atomic(
  p_actor_uid text,p_request_id uuid,p_status text,p_reviewer_note text
)
returns table (id uuid,status text,reviewer_note text,updated_at timestamptz,reviewed_at timestamptz)
language plpgsql security invoker set search_path = ''
as $$
declare
  v_request spark_ai.verification_requests%rowtype;
  v_from_status text;
  v_evidence_types text[];
  v_all_cleared boolean;
  v_sufficient boolean;
  v_now timestamptz := now();
  v_event_type text;
begin
  if p_actor_uid is null or char_length(p_actor_uid)<1 or char_length(p_actor_uid)>128
    or p_request_id is null or p_status not in ('in_review','needs_information','approved','rejected')
    or (p_status<>'in_review' and (p_reviewer_note is null or char_length(btrim(p_reviewer_note))<5 or char_length(p_reviewer_note)>2000)) then
    raise exception using errcode='22023',message='invalid_verification_review';
  end if;
  select * into v_request from spark_ai.verification_requests r where r.workspace_key='spark-ai' and r.id=p_request_id for update;
  if not found then raise exception using errcode='P0002',message='verification_request_not_found'; end if;
  v_from_status := v_request.status;
  if not ((v_from_status='submitted' and p_status in ('in_review','needs_information','approved','rejected')) or (v_from_status='in_review' and p_status in ('needs_information','approved','rejected'))) then
    raise exception using errcode='P0001',message='invalid_verification_transition';
  end if;
  if p_status='approved' then
    select coalesce(array_agg(e.evidence_type),array[]::text[]),coalesce(bool_and(e.scan_status='cleared'),false)
      into v_evidence_types,v_all_cleared from spark_ai.verification_evidence e
      where e.workspace_key='spark-ai' and e.request_id=p_request_id and e.owner_uid=v_request.owner_uid;
    if not v_all_cleared then raise exception using errcode='P0001',message='verification_evidence_not_cleared'; end if;
    v_sufficient := case when v_request.verification_type='identity' then 'government_id_front'=any(v_evidence_types) and 'selfie'=any(v_evidence_types) when v_request.verification_type='professional' then 'professional_certificate'=any(v_evidence_types) or 'professional_license'=any(v_evidence_types) else 'institution_registration'=any(v_evidence_types) or 'institution_letter'=any(v_evidence_types) end;
    if not v_sufficient then raise exception using errcode='P0001',message='verification_evidence_insufficient'; end if;
  end if;
  v_event_type := case when p_status='in_review' then 'review_started' when p_status='needs_information' then 'information_requested' else p_status end;
  update spark_ai.verification_requests r set status=p_status,reviewer_uid=p_actor_uid,reviewer_note=case when p_status='in_review' then null else btrim(p_reviewer_note) end,updated_at=v_now,reviewed_at=case when p_status in ('approved','rejected') then v_now else r.reviewed_at end,retention_expires_at=case when p_status in ('approved','rejected') then v_now+interval '90 days' else r.retention_expires_at end where r.workspace_key='spark-ai' and r.id=p_request_id returning r.* into v_request;
  insert into spark_ai.verification_events(workspace_key,request_id,actor_uid,actor_role,event_type,from_status,to_status,metadata) values('spark-ai',p_request_id,p_actor_uid,'admin',v_event_type,v_from_status,p_status,jsonb_build_object('reviewer_note_present',p_status<>'in_review'));
  insert into spark_ai.workspace_audit_log(workspace_key,actor_uid,target_uid,action,metadata) values('spark-ai',p_actor_uid,v_request.owner_uid,'verification_request_reviewed',jsonb_build_object('request_id',p_request_id,'status',p_status));
  return query select v_request.id,v_request.status,v_request.reviewer_note,v_request.updated_at,v_request.reviewed_at;
end;
$$;
revoke all on function spark_ai.review_verification_request_atomic(text,uuid,text,text) from public,anon,authenticated;
grant execute on function spark_ai.review_verification_request_atomic(text,uuid,text,text) to service_role;
