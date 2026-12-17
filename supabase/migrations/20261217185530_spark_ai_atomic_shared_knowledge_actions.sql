
create or replace function spark_ai.save_shared_knowledge_resource(
  p_actor_uid text,
  p_resource_id uuid,
  p_title text,
  p_summary text,
  p_category text,
  p_content_markdown text,
  p_tags text[]
)
returns table (
  id uuid,title text,summary text,category text,tags text[],status text,published_at timestamptz,updated_at timestamptz
)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_resource spark_ai.shared_knowledge_resources%rowtype;
  v_action text;
begin
  if p_actor_uid is null or char_length(p_actor_uid) < 1 or char_length(p_actor_uid) > 128
    or p_title is null or char_length(btrim(p_title)) < 3 or char_length(btrim(p_title)) > 180
    or char_length(coalesce(p_summary,'')) > 500
    or p_category not in ('getting_started','account_and_security','models_and_usage','workspace_features','policies_and_safety','troubleshooting','announcements','other')
    or p_content_markdown is null or char_length(btrim(p_content_markdown)) < 1 or char_length(p_content_markdown) > 100000
    or p_tags is null or cardinality(p_tags) > 12
    or exists(select 1 from unnest(p_tags) as t(value) where char_length(btrim(t.value)) > 32 or char_length(btrim(t.value)) = 0) then
    raise exception using errcode = '22023', message = 'invalid_shared_knowledge_resource';
  end if;
  if p_resource_id is null then
    insert into spark_ai.shared_knowledge_resources(
      workspace_key,title,summary,category,content_markdown,tags,status,created_by,updated_by
    ) values (
      'spark-ai',btrim(p_title),btrim(coalesce(p_summary,'')),p_category,btrim(p_content_markdown),p_tags,'draft',p_actor_uid,p_actor_uid
    ) returning * into v_resource;
    v_action := 'shared_knowledge_resource_created';
  else
    select * into v_resource from spark_ai.shared_knowledge_resources r
      where r.workspace_key='spark-ai' and r.id=p_resource_id for update;
    if not found then raise exception using errcode = 'P0002', message = 'shared_knowledge_resource_not_found'; end if;
    update spark_ai.shared_knowledge_resources r
      set title=btrim(p_title),summary=btrim(coalesce(p_summary,'')),category=p_category,
          content_markdown=btrim(p_content_markdown),tags=p_tags,status='draft',
          updated_by=p_actor_uid,updated_at=now()
      where r.workspace_key='spark-ai' and r.id=p_resource_id
      returning r.* into v_resource;
    v_action := 'shared_knowledge_resource_updated';
  end if;
  insert into spark_ai.workspace_audit_log(workspace_key,actor_uid,action,metadata)
  values('spark-ai',p_actor_uid,v_action,jsonb_build_object('resource_id',v_resource.id,'category',v_resource.category));
  return query select v_resource.id,v_resource.title,v_resource.summary,v_resource.category,
    v_resource.tags,v_resource.status,v_resource.published_at,v_resource.updated_at;
end;
$$;

create or replace function spark_ai.set_shared_knowledge_resource_status(
  p_actor_uid text,
  p_resource_id uuid,
  p_status text
)
returns table (id uuid,title text,status text,published_at timestamptz,updated_at timestamptz)
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_resource spark_ai.shared_knowledge_resources%rowtype;
begin
  if p_actor_uid is null or char_length(p_actor_uid) < 1 or char_length(p_actor_uid) > 128
    or p_resource_id is null or p_status not in ('draft','published','archived') then
    raise exception using errcode = '22023', message = 'invalid_shared_knowledge_status';
  end if;
  select * into v_resource from spark_ai.shared_knowledge_resources r
    where r.workspace_key='spark-ai' and r.id=p_resource_id for update;
  if not found then raise exception using errcode = 'P0002', message = 'shared_knowledge_resource_not_found'; end if;
  update spark_ai.shared_knowledge_resources r
    set status=p_status,updated_by=p_actor_uid,updated_at=now(),
        published_by=case when p_status='published' then p_actor_uid else r.published_by end,
        published_at=case when p_status='published' then now() else r.published_at end
    where r.workspace_key='spark-ai' and r.id=p_resource_id
    returning r.* into v_resource;
  insert into spark_ai.workspace_audit_log(workspace_key,actor_uid,action,metadata)
  values('spark-ai',p_actor_uid,'shared_knowledge_resource_status_changed',jsonb_build_object('resource_id',v_resource.id,'status',p_status));
  return query select v_resource.id,v_resource.title,v_resource.status,v_resource.published_at,v_resource.updated_at;
end;
$$;

revoke all on function spark_ai.save_shared_knowledge_resource(text,uuid,text,text,text,text,text[]) from public, anon, authenticated;
revoke all on function spark_ai.set_shared_knowledge_resource_status(text,uuid,text) from public, anon, authenticated;
grant execute on function spark_ai.save_shared_knowledge_resource(text,uuid,text,text,text,text,text[]) to service_role;
grant execute on function spark_ai.set_shared_knowledge_resource_status(text,uuid,text) to service_role;
