
create or replace function spark_ai.create_support_ticket_atomic(
  p_owner_uid text,p_subject text,p_category text,p_message text
)
returns table(id uuid,subject text,category text,status text,created_at timestamptz,updated_at timestamptz,last_message_at timestamptz)
language plpgsql security invoker set search_path=''
as $$
declare v_ticket spark_ai.support_tickets%rowtype; v_now timestamptz:=now();
begin
 if p_owner_uid is null or char_length(p_owner_uid)<1 or char_length(p_owner_uid)>128
   or p_subject is null or char_length(btrim(p_subject))<4 or char_length(btrim(p_subject))>140
   or p_category not in ('account','billing','technical','knowledge_base','other')
   or p_message is null or char_length(btrim(p_message))<1 or char_length(btrim(p_message))>10000 then
  raise exception using errcode='22023',message='invalid_support_ticket';
 end if;
 insert into spark_ai.support_tickets(workspace_key,owner_uid,subject,category,status,created_at,updated_at,last_message_at)
 values('spark-ai',p_owner_uid,btrim(p_subject),p_category,'open',v_now,v_now,v_now) returning * into v_ticket;
 insert into spark_ai.support_ticket_messages(ticket_id,owner_uid,author_uid,author_role,body,is_internal)
 values(v_ticket.id,p_owner_uid,p_owner_uid,'member',btrim(p_message),false);
 return query select v_ticket.id,v_ticket.subject,v_ticket.category,v_ticket.status,v_ticket.created_at,v_ticket.updated_at,v_ticket.last_message_at;
end;
$$;

create or replace function spark_ai.reply_support_ticket_atomic(
  p_actor_uid text,p_ticket_id uuid,p_message text
)
returns table(id uuid,status text,updated_at timestamptz,last_message_at timestamptz)
language plpgsql security invoker set search_path=''
as $$
declare v_ticket spark_ai.support_tickets%rowtype; v_now timestamptz:=now();
begin
 if p_actor_uid is null or char_length(p_actor_uid)<1 or char_length(p_actor_uid)>128
   or p_ticket_id is null or p_message is null or char_length(btrim(p_message))<1 or char_length(btrim(p_message))>10000 then
  raise exception using errcode='22023',message='invalid_support_reply';
 end if;
 select * into v_ticket from spark_ai.support_tickets t
  where t.workspace_key='spark-ai' and t.id=p_ticket_id and t.owner_uid=p_actor_uid for update;
 if not found then raise exception using errcode='P0002',message='support_ticket_not_found'; end if;
 if v_ticket.status='closed' then raise exception using errcode='P0001',message='support_ticket_closed'; end if;
 insert into spark_ai.support_ticket_messages(ticket_id,owner_uid,author_uid,author_role,body,is_internal)
 values(p_ticket_id,p_actor_uid,p_actor_uid,'member',btrim(p_message),false);
 update spark_ai.support_tickets t set status='open',updated_at=v_now,last_message_at=v_now
  where t.workspace_key='spark-ai' and t.id=p_ticket_id returning t.* into v_ticket;
 return query select v_ticket.id,v_ticket.status,v_ticket.updated_at,v_ticket.last_message_at;
end;
$$;

create or replace function spark_ai.admin_reply_support_ticket_atomic(
  p_actor_uid text,p_actor_role text,p_ticket_id uuid,p_message text,p_internal boolean
)
returns table(id uuid,status text,updated_at timestamptz,internal boolean)
language plpgsql security invoker set search_path=''
as $$
declare v_ticket spark_ai.support_tickets%rowtype; v_now timestamptz:=now();
begin
 if p_actor_uid is null or char_length(p_actor_uid)<1 or char_length(p_actor_uid)>128
   or p_actor_role not in ('admin','founder') or p_ticket_id is null
   or p_message is null or char_length(btrim(p_message))<1 or char_length(btrim(p_message))>10000
   or p_internal is null then
  raise exception using errcode='22023',message='invalid_support_admin_reply';
 end if;
 select * into v_ticket from spark_ai.support_tickets t
  where t.workspace_key='spark-ai' and t.id=p_ticket_id for update;
 if not found then raise exception using errcode='P0002',message='support_ticket_not_found'; end if;
 if v_ticket.status='closed' and not p_internal then raise exception using errcode='P0001',message='support_ticket_closed'; end if;
 insert into spark_ai.support_ticket_messages(ticket_id,owner_uid,author_uid,author_role,body,is_internal)
 values(p_ticket_id,v_ticket.owner_uid,p_actor_uid,p_actor_role,btrim(p_message),p_internal);
 if not p_internal then
  update spark_ai.support_tickets t set status='waiting_on_user',updated_at=v_now,last_message_at=v_now
   where t.workspace_key='spark-ai' and t.id=p_ticket_id returning t.* into v_ticket;
 else
  update spark_ai.support_tickets t set updated_at=v_now
   where t.workspace_key='spark-ai' and t.id=p_ticket_id returning t.* into v_ticket;
 end if;
 insert into spark_ai.workspace_audit_log(workspace_key,actor_uid,target_uid,action,metadata)
 values('spark-ai',p_actor_uid,v_ticket.owner_uid,case when p_internal then 'support_ticket_internal_note_added' else 'support_ticket_replied' end,jsonb_build_object('ticket_id',p_ticket_id));
 return query select v_ticket.id,v_ticket.status,v_ticket.updated_at,p_internal;
end;
$$;

create or replace function spark_ai.set_support_ticket_status_atomic(
  p_actor_uid text,p_ticket_id uuid,p_status text
)
returns table(id uuid,status text,updated_at timestamptz)
language plpgsql security invoker set search_path=''
as $$
declare v_ticket spark_ai.support_tickets%rowtype; v_now timestamptz:=now();
begin
 if p_actor_uid is null or char_length(p_actor_uid)<1 or char_length(p_actor_uid)>128
   or p_ticket_id is null or p_status not in ('open','in_progress','waiting_on_user','resolved','closed') then
  raise exception using errcode='22023',message='invalid_support_status';
 end if;
 select * into v_ticket from spark_ai.support_tickets t where t.workspace_key='spark-ai' and t.id=p_ticket_id for update;
 if not found then raise exception using errcode='P0002',message='support_ticket_not_found'; end if;
 update spark_ai.support_tickets t set status=p_status,updated_at=v_now where t.workspace_key='spark-ai' and t.id=p_ticket_id returning t.* into v_ticket;
 insert into spark_ai.workspace_audit_log(workspace_key,actor_uid,action,metadata)
 values('spark-ai',p_actor_uid,'support_ticket_status_changed',jsonb_build_object('ticket_id',p_ticket_id,'status',p_status));
 return query select v_ticket.id,v_ticket.status,v_ticket.updated_at;
end;
$$;

revoke all on function spark_ai.create_support_ticket_atomic(text,text,text,text) from public,anon,authenticated;
revoke all on function spark_ai.reply_support_ticket_atomic(text,uuid,text) from public,anon,authenticated;
revoke all on function spark_ai.admin_reply_support_ticket_atomic(text,text,uuid,text,boolean) from public,anon,authenticated;
revoke all on function spark_ai.set_support_ticket_status_atomic(text,uuid,text) from public,anon,authenticated;
grant execute on function spark_ai.create_support_ticket_atomic(text,text,text,text) to service_role;
grant execute on function spark_ai.reply_support_ticket_atomic(text,uuid,text) to service_role;
grant execute on function spark_ai.admin_reply_support_ticket_atomic(text,text,uuid,text,boolean) to service_role;
grant execute on function spark_ai.set_support_ticket_status_atomic(text,uuid,text) to service_role;
