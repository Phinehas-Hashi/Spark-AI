-- Make Founder member governance and its audit event one transaction.
-- Workspace membership removal never deletes the Firebase identity or personal data.
create or replace function spark_ai.manage_workspace_member(
  p_actor_uid text,
  p_target_uid text,
  p_action text,
  p_role text default null,
  p_status text default null
) returns jsonb
language plpgsql
security definer
set search_path = 'spark_ai', 'pg_temp'
as $function$
declare
  v_actor spark_ai.workspace_members%rowtype;
  v_target spark_ai.workspace_members%rowtype;
  v_action_name text;
begin
  if p_actor_uid is null or length(p_actor_uid)=0
     or p_target_uid is null or length(p_target_uid)=0
     or p_action is null
     or p_action not in ('set_member_status','change_member_role','remove_member') then
    return jsonb_build_object('ok',false,'code','invalid_request');
  end if;

  select * into v_actor
    from spark_ai.workspace_members
   where workspace_key='spark-ai' and member_uid=p_actor_uid
     and role='founder' and status='active'
   for share;
  if not found then
    return jsonb_build_object('ok',false,'code','forbidden');
  end if;

  select * into v_target
    from spark_ai.workspace_members
   where workspace_key='spark-ai' and member_uid=p_target_uid
   for update;
  if not found then
    return jsonb_build_object('ok',false,'code','not_found');
  end if;
  if v_target.role='founder' then
    return jsonb_build_object('ok',false,'code','founder_protected');
  end if;

  if p_action='set_member_status' then
    if p_status is null or p_status not in ('active','suspended') then
      return jsonb_build_object('ok',false,'code','invalid_status');
    end if;
    if v_target.status=p_status then
      return jsonb_build_object('ok',true,'status',p_status,'unchanged',true);
    end if;
    update spark_ai.workspace_members
       set status=p_status,updated_at=now()
     where workspace_key='spark-ai' and member_uid=p_target_uid and role<>'founder';
    v_action_name := case when p_status='suspended' then 'member_suspended' else 'member_reactivated' end;
    insert into spark_ai.workspace_audit_log(workspace_key,actor_uid,target_uid,action,metadata)
    values('spark-ai',p_actor_uid,p_target_uid,v_action_name,jsonb_build_object('email',v_target.email));
    return jsonb_build_object('ok',true,'status',p_status);
  elsif p_action='change_member_role' then
    if p_role is null or p_role not in ('admin','member') then
      return jsonb_build_object('ok',false,'code','invalid_role');
    end if;
    update spark_ai.workspace_members
       set role=p_role,updated_at=now()
     where workspace_key='spark-ai' and member_uid=p_target_uid and role<>'founder';
    insert into spark_ai.workspace_audit_log(workspace_key,actor_uid,target_uid,action,metadata)
    values('spark-ai',p_actor_uid,p_target_uid,'member_role_changed',jsonb_build_object('email',v_target.email,'role',p_role));
    return jsonb_build_object('ok',true,'role',p_role);
  else
    delete from spark_ai.workspace_members
     where workspace_key='spark-ai' and member_uid=p_target_uid and role<>'founder';
    insert into spark_ai.workspace_audit_log(workspace_key,actor_uid,target_uid,action,metadata)
    values('spark-ai',p_actor_uid,p_target_uid,'member_removed',jsonb_build_object('email',v_target.email,'account_deleted',false));
    return jsonb_build_object('ok',true,'removed',true,'accountDeleted',false);
  end if;
end;
$function$;

revoke all on function spark_ai.manage_workspace_member(text,text,text,text,text) from public,anon,authenticated;
grant execute on function spark_ai.manage_workspace_member(text,text,text,text,text) to service_role;
