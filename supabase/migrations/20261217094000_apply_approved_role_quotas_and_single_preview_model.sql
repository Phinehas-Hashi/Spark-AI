alter table spark_ai.chat_reservations add column if not exists estimated_output_tokens integer not null default 0;

CREATE OR REPLACE FUNCTION spark_ai.reserve_chat_quota(p_owner_uid text, p_estimated_input_tokens integer, p_environment_enabled boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'spark_ai', 'pg_temp'
AS $function$
declare
  v_plan text;
  v_role text := 'member';
  v_enabled boolean;
  v_daily_limit integer;
  v_monthly_limit integer;
  v_input_limit integer;
  v_output_limit integer;
  v_today date := (now() at time zone 'utc')::date;
  v_month date := date_trunc('month', now() at time zone 'utc')::date;
  v_controls spark_ai.workspace_platform_controls%rowtype;
  v_used_day bigint;
  v_used_month bigint;
  v_pending_day bigint;
  v_pending_month bigint;
  v_used_input bigint;
  v_pending_input bigint;
  v_used_output bigint;
  v_pending_output bigint;
  v_reservation uuid;
begin
  if p_owner_uid is null or length(p_owner_uid)=0
     or p_estimated_input_tokens is null or p_estimated_input_tokens<0 then
    return jsonb_build_object('allowed',false,'reason','invalid_request');
  end if;

  -- One workspace lock serializes all reservations across members.
  perform pg_advisory_xact_lock(hashtextextended('spark-ai-workspace-chat',0));
  perform pg_advisory_xact_lock(hashtextextended(p_owner_uid,0));

  update spark_ai.chat_reservations
     set status='released'
   where status='pending' and created_at<now()-interval '10 minutes';

  select * into v_controls
    from spark_ai.workspace_platform_controls
   where workspace_key='spark-ai'
   for update;

  if coalesce(v_controls.emergency_lockdown,false) then
    return jsonb_build_object('allowed',false,'reason','platform_lockdown');
  end if;
  if not coalesce(v_controls.chat_enabled_override,p_environment_enabled) then
    return jsonb_build_object('allowed',false,'reason','chat_disabled');
  end if;

  insert into spark_ai.account_entitlements(owner_uid)
  values(p_owner_uid) on conflict(owner_uid) do nothing;

  select plan,ai_enabled into v_plan,v_enabled
    from spark_ai.account_entitlements where owner_uid=p_owner_uid;

  if not coalesce(v_enabled,false) then
    return jsonb_build_object('allowed',false,'reason','access_suspended');
  end if;

  select role into v_role
    from spark_ai.workspace_members
   where workspace_key='spark-ai' and member_uid=p_owner_uid and status='active'
   limit 1;

  if v_role='founder' then
    v_plan:='founder'; v_daily_limit:=null; v_monthly_limit:=null;
    v_input_limit:=8000; v_output_limit:=1500;
  elsif v_role='admin' then
    v_plan:='admin'; v_daily_limit:=100; v_monthly_limit:=2000;
    v_input_limit:=8000; v_output_limit:=1500;
  elsif v_plan='premium' then
    v_plan:='premium'; v_daily_limit:=100; v_monthly_limit:=3000;
    v_input_limit:=8000; v_output_limit:=1500;
  else
    v_plan:='free'; v_daily_limit:=10; v_monthly_limit:=200;
    v_input_limit:=4000; v_output_limit:=768;
  end if;

  if p_estimated_input_tokens>v_input_limit then
    return jsonb_build_object('allowed',false,'reason','input_limit','plan',v_plan,'maxInputTokens',v_input_limit);
  end if;

  select coalesce(sum(request_count),0) into v_used_day
    from spark_ai.usage_daily where usage_date=v_today;
  select coalesce(sum(request_count),0) into v_used_month
    from spark_ai.usage_daily where usage_date>=v_month and usage_date<=v_today;
  select count(*) into v_pending_day
    from spark_ai.chat_reservations where reserved_date=v_today and status='pending';
  select count(*) into v_pending_month
    from spark_ai.chat_reservations where reserved_month=v_month and status='pending';

  select coalesce(sum(input_tokens),0) into v_used_input
    from spark_ai.usage_daily where usage_date>=v_month and usage_date<=v_today;
  select coalesce(sum(estimated_input_tokens),0) into v_pending_input
    from spark_ai.chat_reservations where reserved_month=v_month and status='pending';
  select coalesce(sum(output_tokens),0) into v_used_output
    from spark_ai.usage_daily where usage_date>=v_month and usage_date<=v_today;
  select coalesce(sum(estimated_output_tokens),0) into v_pending_output
    from spark_ai.chat_reservations where reserved_month=v_month and status='pending';

  if v_controls.daily_request_limit is not null
     and v_used_day+v_pending_day>=v_controls.daily_request_limit then
    return jsonb_build_object('allowed',false,'reason','workspace_daily_limit','workspaceDailyLimit',v_controls.daily_request_limit);
  end if;
  if v_controls.monthly_request_limit is not null
     and v_used_month+v_pending_month>=v_controls.monthly_request_limit then
    return jsonb_build_object('allowed',false,'reason','workspace_monthly_limit','workspaceMonthlyLimit',v_controls.monthly_request_limit);
  end if;
  if v_controls.monthly_input_token_limit is not null
     and v_used_input+v_pending_input+p_estimated_input_tokens>v_controls.monthly_input_token_limit then
    return jsonb_build_object('allowed',false,'reason','workspace_input_token_limit','workspaceInputTokenLimit',v_controls.monthly_input_token_limit);
  end if;
  if v_controls.monthly_output_token_limit is not null
     and v_used_output+v_pending_output+v_output_limit>v_controls.monthly_output_token_limit then
    return jsonb_build_object('allowed',false,'reason','workspace_output_token_limit','workspaceOutputTokenLimit',v_controls.monthly_output_token_limit);
  end if;

  select coalesce(sum(request_count),0)::integer into v_used_day
    from spark_ai.usage_daily where owner_uid=p_owner_uid and usage_date=v_today;
  select coalesce(sum(request_count),0)::integer into v_used_month
    from spark_ai.usage_daily where owner_uid=p_owner_uid and usage_date>=v_month and usage_date<=v_today;
  select count(*)::integer into v_pending_day
    from spark_ai.chat_reservations where owner_uid=p_owner_uid and reserved_date=v_today and status='pending';
  select count(*)::integer into v_pending_month
    from spark_ai.chat_reservations where owner_uid=p_owner_uid and reserved_month=v_month and status='pending';

  if v_daily_limit is not null and v_used_day+v_pending_day>=v_daily_limit then
    return jsonb_build_object('allowed',false,'reason','daily_limit','plan',v_plan,'dailyLimit',v_daily_limit,
      'dailyUsed',v_used_day+v_pending_day,'monthlyLimit',v_monthly_limit,'monthlyUsed',v_used_month+v_pending_month);
  end if;
  if v_monthly_limit is not null and v_used_month+v_pending_month>=v_monthly_limit then
    return jsonb_build_object('allowed',false,'reason','monthly_limit','plan',v_plan,'dailyLimit',v_daily_limit,
      'dailyUsed',v_used_day+v_pending_day,'monthlyLimit',v_monthly_limit,'monthlyUsed',v_used_month+v_pending_month);
  end if;

  insert into spark_ai.chat_reservations(owner_uid,reserved_date,reserved_month,estimated_input_tokens,estimated_output_tokens)
  values(p_owner_uid,v_today,v_month,p_estimated_input_tokens,v_output_limit)
  returning id into v_reservation;

  return jsonb_build_object('allowed',true,'reservationId',v_reservation,'plan',v_plan,
    'dailyLimit',v_daily_limit,'dailyUsed',v_used_day+v_pending_day+1,
    'monthlyLimit',v_monthly_limit,'monthlyUsed',v_used_month+v_pending_month+1,
    'maxInputTokens',v_input_limit,'maxOutputTokens',v_output_limit);
end;
$function$


CREATE OR REPLACE FUNCTION spark_ai.complete_chat_reservation(p_owner_uid text, p_reservation_id uuid, p_input_tokens bigint, p_output_tokens bigint)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'spark_ai', 'pg_temp'
AS $function$
declare
  v_date date;
  v_output_reserved integer;
begin
  perform pg_advisory_xact_lock(hashtextextended('spark-ai-workspace-chat',0));
  select reserved_date,estimated_output_tokens
    into v_date,v_output_reserved
    from spark_ai.chat_reservations
   where id=p_reservation_id and owner_uid=p_owner_uid and status='pending'
   for update;
  if not found then return false; end if;

  update spark_ai.chat_reservations
     set status='completed',completed_at=now()
   where id=p_reservation_id and owner_uid=p_owner_uid and status='pending';

  perform spark_ai.increment_usage(
    p_owner_uid,v_date,1,
    greatest(coalesce(p_input_tokens,0),0),
    least(greatest(coalesce(p_output_tokens,0),0),v_output_reserved)
  );
  return true;
end;
$function$


revoke all on function spark_ai.reserve_chat_quota(text,integer,boolean) from public, anon, authenticated;
grant execute on function spark_ai.reserve_chat_quota(text,integer,boolean) to service_role;
revoke all on function spark_ai.complete_chat_reservation(text,uuid,bigint,bigint) from public, anon, authenticated;
grant execute on function spark_ai.complete_chat_reservation(text,uuid,bigint,bigint) to service_role;
