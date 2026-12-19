update spark_ai.workspace_model_policy
set allowed_model_ids = array[
  'nvidia/nemotron-3.5-lightning-free',
  'recursive/flint-v1.1',
  'reflection/beam-contributor',
  'stealth/glyph-cluster',
  'subquadratic/subq-savant-1.4'
]::text[],
    pricing_policy = 'free_only',
    paid_models_allowed = false,
    paid_fallbacks_allowed = false,
    external_execution_enabled = false,
    updated_at = now()
where workspace_key = 'spark-ai';

create or replace function spark_ai.delete_conversation_for_owner(
  p_owner_uid text,
  p_conversation_id uuid
)
returns boolean
language plpgsql
security invoker
set search_path = pg_catalog
as $$
begin
  if not exists (
    select 1
    from spark_ai.conversations
    where id = p_conversation_id
      and owner_uid = p_owner_uid
  ) then
    return false;
  end if;

  delete from spark_ai.messages
  where conversation_id = p_conversation_id;

  delete from spark_ai.conversations
  where id = p_conversation_id
    and owner_uid = p_owner_uid;

  return found;
end;
$$;

revoke all on function spark_ai.delete_conversation_for_owner(text, uuid) from public, anon, authenticated;
grant execute on function spark_ai.delete_conversation_for_owner(text, uuid) to service_role;
