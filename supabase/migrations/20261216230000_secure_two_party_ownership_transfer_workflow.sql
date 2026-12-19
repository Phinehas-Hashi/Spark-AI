create or replace function spark_ai.request_ownership_transfer(
 p_actor_uid text,p_proposed_owner_email text,p_reason text default ''
) returns jsonb
language plpgsql security definer set search_path='spark_ai','pg_temp'
as $function$
declare v_owner spark_ai.workspace_members%rowtype; v_target spark_ai.workspace_members%rowtype; v_request spark_ai.ownership_transfer_requests%rowtype;
begin
 select * into v_owner from spark_ai.workspace_members where workspace_key='spark-ai' and member_uid=p_actor_uid and role='founder' and status='active' for update;
 if not found then raise exception 'Only the active Founder may request ownership transfer.'; end if;
 if p_proposed_owner_email is null or length(trim(p_proposed_owner_email))>320 or position('@' in p_proposed_owner_email)=0 then raise exception 'Enter a valid proposed owner email.'; end if;
 select * into v_target from spark_ai.workspace_members where workspace_key='spark-ai' and lower(email)=lower(trim(p_proposed_owner_email)) and status='active';
 if not found or v_target.role='founder' then raise exception 'The proposed owner must be an existing active workspace member.'; end if;
 if exists(select 1 from spark_ai.ownership_transfer_requests where workspace_key='spark-ai' and status='pending' and expires_at>now()) then raise exception 'A pending ownership request already exists.'; end if;
 insert into spark_ai.ownership_transfer_requests(workspace_key,current_owner_uid,proposed_owner_uid,proposed_owner_email,requested_by_uid,reason,status,expires_at)
 values('spark-ai',p_actor_uid,v_target.member_uid,lower(v_target.email),p_actor_uid,left(coalesce(p_reason,''),1000),'pending',now()+interval '48 hours')
 returning * into v_request;
 insert into spark_ai.workspace_audit_log(workspace_key,actor_uid,action,target_uid,metadata)
 values('spark-ai',p_actor_uid,'ownership_transfer_requested',v_target.member_uid,jsonb_build_object('request_id',v_request.id,'expires_at',v_request.expires_at));
 return jsonb_build_object('id',v_request.id,'proposed_owner_email',v_request.proposed_owner_email,'status',v_request.status,'expires_at',v_request.expires_at,'created_at',v_request.created_at);
end;$function$;

create or replace function spark_ai.respond_ownership_transfer(p_actor_uid text,p_request_id uuid,p_accept boolean)
returns jsonb language plpgsql security definer set search_path='spark_ai','pg_temp'
as $function$
declare v_request spark_ai.ownership_transfer_requests%rowtype; v_new spark_ai.workspace_members%rowtype; v_old spark_ai.workspace_members%rowtype;
begin
 if p_actor_uid is null or p_request_id is null or p_accept is null then raise exception 'Invalid ownership response.'; end if;
 select * into v_request from spark_ai.ownership_transfer_requests where id=p_request_id and workspace_key='spark-ai' for update;
 if not found or v_request.status<>'pending' then raise exception 'Pending ownership request not found.'; end if;
 if v_request.expires_at<=now() then update spark_ai.ownership_transfer_requests set status='expired',updated_at=now() where id=v_request.id; raise exception 'Ownership request has expired.'; end if;
 if p_actor_uid<>v_request.proposed_owner_uid then raise exception 'Only the proposed owner can accept or decline this request.'; end if;
 select * into v_old from spark_ai.workspace_members where workspace_key='spark-ai' and member_uid=v_request.current_owner_uid and role='founder' and status='active' for update;
 if not found then raise exception 'Current Founder authority is no longer valid; request recovery review.'; end if;
 select * into v_new from spark_ai.workspace_members where workspace_key='spark-ai' and member_uid=p_actor_uid and status='active' for update;
 if not found then raise exception 'Proposed owner must remain an active member.'; end if;
 if not p_accept then
  update spark_ai.ownership_transfer_requests set status='declined',updated_at=now() where id=v_request.id;
  insert into spark_ai.workspace_audit_log(workspace_key,actor_uid,action,target_uid,metadata) values('spark-ai',p_actor_uid,'ownership_transfer_declined',v_old.member_uid,jsonb_build_object('request_id',v_request.id));
  return jsonb_build_object('status','declined');
 end if;
 update spark_ai.ownership_transfer_requests set status='completed',accepted_at=now(),completed_at=now(),updated_at=now() where id=v_request.id;
 update spark_ai.workspace_members set role='admin',updated_at=now() where workspace_key='spark-ai' and member_uid=v_old.member_uid;
 update spark_ai.workspace_members set role='founder',updated_at=now() where workspace_key='spark-ai' and member_uid=v_new.member_uid;
 insert into spark_ai.workspace_ownership_history(workspace_key,owner_uid,owner_email,change_type,transfer_request_id,changed_by_uid,notes)
 values('spark-ai',v_new.member_uid,v_new.email,'transfer',v_request.id,p_actor_uid,v_request.reason);
 insert into spark_ai.workspace_audit_log(workspace_key,actor_uid,action,target_uid,metadata)
 values('spark-ai',p_actor_uid,'ownership_transferred',v_old.member_uid,jsonb_build_object('request_id',v_request.id,'previous_owner',v_old.email,'new_owner',v_new.email));
 return jsonb_build_object('status','completed','new_owner_email',v_new.email,'previous_owner_email',v_old.email);
end;$function$;

revoke all on function spark_ai.request_ownership_transfer(text,text,text) from public,anon,authenticated;
grant execute on function spark_ai.request_ownership_transfer(text,text,text) to service_role;
revoke all on function spark_ai.respond_ownership_transfer(text,uuid,boolean) from public,anon,authenticated;
grant execute on function spark_ai.respond_ownership_transfer(text,uuid,boolean) to service_role;
