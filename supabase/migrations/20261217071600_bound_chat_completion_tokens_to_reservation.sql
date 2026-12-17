create or replace function spark_ai.complete_chat_reservation(
  p_owner_uid text,
  p_reservation_id uuid,
  p_input_tokens bigint,
  p_output_tokens bigint
)
returns boolean
language plpgsql
security definer
set search_path to 'spark_ai', 'pg_temp'
as $function$
declare
  v_date date;
  v_input_reserved integer;
  v_output_reserved integer;
begin
  perform pg_advisory_xact_lock(hashtextextended('spark-ai-workspace-chat',0));

  select reserved_date, estimated_input_tokens, estimated_output_tokens
    into v_date, v_input_reserved, v_output_reserved
    from spark_ai.chat_reservations
   where id = p_reservation_id
     and owner_uid = p_owner_uid
     and status = 'pending'
   for update;

  if not found then
    return false;
  end if;

  update spark_ai.chat_reservations
     set status = 'completed',
         completed_at = now()
   where id = p_reservation_id
     and owner_uid = p_owner_uid
     and status = 'pending';

  perform spark_ai.increment_usage(
    p_owner_uid,
    v_date,
    1,
    least(greatest(coalesce(p_input_tokens, 0), 0), v_input_reserved),
    least(greatest(coalesce(p_output_tokens, 0), 0), v_output_reserved)
  );

  return true;
end;
$function$;
