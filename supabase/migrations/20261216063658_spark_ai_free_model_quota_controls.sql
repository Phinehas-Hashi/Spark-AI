create table if not exists spark_ai.account_entitlements(owner_uid text primary key,plan text not null default 'free' check(plan in ('free','premium')),ai_enabled boolean not null default true,updated_at timestamptz not null default now());
create table if not exists spark_ai.chat_reservations(id uuid primary key default gen_random_uuid(),owner_uid text not null,reserved_date date not null,reserved_month date not null,estimated_input_tokens integer not null check(estimated_input_tokens>=0),status text not null default 'pending' check(status in ('pending','completed','released')),created_at timestamptz not null default now(),completed_at timestamptz);
create index if not exists chat_reservations_owner_day_idx on spark_ai.chat_reservations(owner_uid,reserved_date,status);
create index if not exists chat_reservations_owner_month_idx on spark_ai.chat_reservations(owner_uid,reserved_month,status);
create or replace function spark_ai.reserve_chat_quota(p_owner_uid text,p_estimated_input_tokens integer) returns jsonb language plpgsql security definer set search_path=spark_ai,pg_temp as $$
declare v_plan text;v_enabled boolean;v_daily_limit integer;v_monthly_limit integer;v_input_limit integer;v_output_limit integer;v_today date:=(now() at time zone 'utc')::date;v_month date:=date_trunc('month',now() at time zone 'utc')::date;v_used_day integer;v_used_month integer;v_pending_day integer;v_pending_month integer;v_reservation uuid;
begin
if p_owner_uid is null or length(p_owner_uid)=0 or p_estimated_input_tokens is null or p_estimated_input_tokens<0 then return jsonb_build_object('allowed',false,'reason','invalid_request');end if;
perform pg_advisory_xact_lock(hashtextextended(p_owner_uid,0));
insert into account_entitlements(owner_uid) values(p_owner_uid) on conflict(owner_uid) do nothing;
select plan,ai_enabled into v_plan,v_enabled from account_entitlements where owner_uid=p_owner_uid;
if not coalesce(v_enabled,false) then return jsonb_build_object('allowed',false,'reason','access_suspended');end if;
if v_plan='premium' then v_daily_limit:=30;v_monthly_limit:=500;v_input_limit:=8000;v_output_limit:=1500;else v_daily_limit:=5;v_monthly_limit:=50;v_input_limit:=4000;v_output_limit:=768;end if;
if p_estimated_input_tokens>v_input_limit then return jsonb_build_object('allowed',false,'reason','input_limit','plan',v_plan,'maxInputTokens',v_input_limit);end if;
select coalesce(sum(request_count),0)::integer into v_used_day from usage_daily where owner_uid=p_owner_uid and usage_date=v_today;
select coalesce(sum(request_count),0)::integer into v_used_month from usage_daily where owner_uid=p_owner_uid and usage_date>=v_month and usage_date<=v_today;
select count(*)::integer into v_pending_day from chat_reservations where owner_uid=p_owner_uid and reserved_date=v_today and status='pending';
select count(*)::integer into v_pending_month from chat_reservations where owner_uid=p_owner_uid and reserved_month=v_month and status='pending';
if v_used_day+v_pending_day>=v_daily_limit then return jsonb_build_object('allowed',false,'reason','daily_limit','plan',v_plan,'dailyLimit',v_daily_limit,'dailyUsed',v_used_day+v_pending_day,'monthlyLimit',v_monthly_limit,'monthlyUsed',v_used_month+v_pending_month);end if;
if v_used_month+v_pending_month>=v_monthly_limit then return jsonb_build_object('allowed',false,'reason','monthly_limit','plan',v_plan,'dailyLimit',v_daily_limit,'dailyUsed',v_used_day+v_pending_day,'monthlyLimit',v_monthly_limit,'monthlyUsed',v_used_month+v_pending_month);end if;
insert into chat_reservations(owner_uid,reserved_date,reserved_month,estimated_input_tokens) values(p_owner_uid,v_today,v_month,p_estimated_input_tokens) returning id into v_reservation;
return jsonb_build_object('allowed',true,'reservationId',v_reservation,'plan',v_plan,'dailyLimit',v_daily_limit,'dailyUsed',v_used_day+v_pending_day+1,'monthlyLimit',v_monthly_limit,'monthlyUsed',v_used_month+v_pending_month+1,'maxInputTokens',v_input_limit,'maxOutputTokens',v_output_limit);
end;$$;
create or replace function spark_ai.complete_chat_reservation(p_owner_uid text,p_reservation_id uuid,p_input_tokens bigint,p_output_tokens bigint) returns boolean language plpgsql security definer set search_path=spark_ai,pg_temp as $$
declare v_date date;begin select reserved_date into v_date from chat_reservations where id=p_reservation_id and owner_uid=p_owner_uid and status='pending' for update;if not found then return false;end if;
update chat_reservations set status='completed',completed_at=now() where id=p_reservation_id and owner_uid=p_owner_uid and status='pending';
perform increment_usage(p_owner_uid,v_date,1,greatest(coalesce(p_input_tokens,0),0),greatest(coalesce(p_output_tokens,0),0));return true;end;$$;
create or replace function spark_ai.release_chat_reservation(p_owner_uid text,p_reservation_id uuid) returns boolean language sql security definer set search_path=spark_ai,pg_temp as $$
with released as(update chat_reservations set status='released' where id=p_reservation_id and owner_uid=p_owner_uid and status='pending' returning id) select exists(select 1 from released);$$;
revoke all on spark_ai.account_entitlements,spark_ai.chat_reservations from public,anon,authenticated;
grant select,insert,update,delete on spark_ai.account_entitlements,spark_ai.chat_reservations to service_role;
revoke all on function spark_ai.reserve_chat_quota(text,integer) from public,anon,authenticated;
revoke all on function spark_ai.complete_chat_reservation(text,uuid,bigint,bigint) from public,anon,authenticated;
revoke all on function spark_ai.release_chat_reservation(text,uuid) from public,anon,authenticated;
grant execute on function spark_ai.reserve_chat_quota(text,integer) to service_role;
grant execute on function spark_ai.complete_chat_reservation(text,uuid,bigint,bigint) to service_role;
grant execute on function spark_ai.release_chat_reservation(text,uuid) to service_role;
alter default privileges for role postgres in schema spark_ai revoke all on tables from public,anon,authenticated;
alter default privileges for role postgres in schema spark_ai grant all on tables to service_role;