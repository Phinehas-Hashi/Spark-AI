create or replace function spark_ai.set_workspace_platform_controls(
  p_actor_uid text,
  p_emergency_lockdown boolean,
  p_chat_enabled_override boolean,
  p_daily_request_limit integer,
  p_monthly_request_limit integer,
  p_monthly_input_token_limit bigint,
  p_monthly_output_token_limit bigint
) returns jsonb
language plpgsql
security definer
set search_path = 'spark_ai', 'pg_temp'
as $function$
declare
  v_control spark_ai.workspace_platform_controls%rowtype;
begin
  if p_actor_uid is null or length(p_actor_uid)=0
     or p_emergency_lockdown is null
     or (p_daily_request_limit is not null and p_daily_request_limit<0)
     or (p_monthly_request_limit is not null and p_monthly_request_limit<0)
     or (p_monthly_input_token_limit is not null and p_monthly_input_token_limit<0)
     or (p_monthly_output_token_limit is not null and p_monthly_output_token_limit<0) then
    raise exception 'Invalid workspace platform controls.';
  end if;

  if not exists (
    select 1 from spark_ai.workspace_members
     where workspace_key='spark-ai' and member_uid=p_actor_uid
       and role='founder' and status='active'
  ) then
    raise exception 'Founder authorization is required.';
  end if;

  insert into spark_ai.workspace_platform_controls(
    workspace_key,emergency_lockdown,chat_enabled_override,daily_request_limit,
    monthly_request_limit,monthly_input_token_limit,monthly_output_token_limit,
    updated_by_uid,updated_at
  ) values (
    'spark-ai',p_emergency_lockdown,p_chat_enabled_override,p_daily_request_limit,
    p_monthly_request_limit,p_monthly_input_token_limit,p_monthly_output_token_limit,
    p_actor_uid,now()
  )
  on conflict(workspace_key) do update set
    emergency_lockdown=excluded.emergency_lockdown,
    chat_enabled_override=excluded.chat_enabled_override,
    daily_request_limit=excluded.daily_request_limit,
    monthly_request_limit=excluded.monthly_request_limit,
    monthly_input_token_limit=excluded.monthly_input_token_limit,
    monthly_output_token_limit=excluded.monthly_output_token_limit,
    updated_by_uid=excluded.updated_by_uid,
    updated_at=now()
  returning * into v_control;

  insert into spark_ai.workspace_audit_log(
    workspace_key,actor_uid,action,metadata
  ) values (
    'spark-ai',p_actor_uid,'platform_controls_updated',
    jsonb_build_object(
      'emergency_lockdown',v_control.emergency_lockdown,
      'chat_enabled_override',v_control.chat_enabled_override,
      'daily_request_limit',v_control.daily_request_limit,
      'monthly_request_limit',v_control.monthly_request_limit,
      'monthly_input_token_limit',v_control.monthly_input_token_limit,
      'monthly_output_token_limit',v_control.monthly_output_token_limit
    )
  );

  return jsonb_build_object(
    'emergency_lockdown',v_control.emergency_lockdown,
    'chat_enabled_override',v_control.chat_enabled_override,
    'daily_request_limit',v_control.daily_request_limit,
    'monthly_request_limit',v_control.monthly_request_limit,
    'monthly_input_token_limit',v_control.monthly_input_token_limit,
    'monthly_output_token_limit',v_control.monthly_output_token_limit,
    'updated_at',v_control.updated_at
  );
end;
$function$;

revoke all on function spark_ai.set_workspace_platform_controls(text,boolean,boolean,integer,integer,bigint,bigint) from public,anon,authenticated;
grant execute on function spark_ai.set_workspace_platform_controls(text,boolean,boolean,integer,integer,bigint,bigint) to service_role;
