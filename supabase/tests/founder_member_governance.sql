-- Rollback-only regression test for manage_workspace_member.
-- Run ONLY against an isolated Spark AI test/preview database after applying
-- 20261218120000_spark_ai_atomic_founder_member_governance.sql.
-- All synthetic rows and audit events are rolled back at the end.
begin;

insert into spark_ai.workspace_members
  (workspace_key,member_uid,email,display_name,role,status)
values
  ('spark-ai','__founder_member_rpc_test__','founder-member-rpc-test@example.invalid','Founder RPC Test Member','member','active'),
  ('spark-ai','__founder_admin_rpc_test__','founder-admin-rpc-test@example.invalid','Founder RPC Test Admin','admin','active');

set local role service_role;

do $test$
declare
  v_founder_uid text;
  v_result jsonb;
  v_audit_before bigint;
  v_audit_after bigint;
begin
  select member_uid into v_founder_uid
    from spark_ai.workspace_members
   where workspace_key='spark-ai' and role='founder' and status='active'
   limit 1;
  if v_founder_uid is null then
    raise exception 'TEST FAILED: no active Founder exists in this isolated test database.';
  end if;

  v_result := spark_ai.manage_workspace_member(
    '__founder_admin_rpc_test__','__founder_member_rpc_test__','set_member_status',null,'suspended');
  if v_result->>'ok'<>'false' or v_result->>'code'<>'forbidden' then
    raise exception 'TEST FAILED: Administrator must not manage workspace members: %',v_result;
  end if;

  v_result := spark_ai.manage_workspace_member(
    '__founder_member_rpc_test__','__founder_member_rpc_test__','set_member_status',null,'suspended');
  if v_result->>'ok'<>'false' or v_result->>'code'<>'forbidden' then
    raise exception 'TEST FAILED: Standard member must not manage workspace members: %',v_result;
  end if;

  select count(*) into v_audit_before
    from spark_ai.workspace_audit_log
   where target_uid='__founder_member_rpc_test__';

  v_result := spark_ai.manage_workspace_member(
    v_founder_uid,'__founder_member_rpc_test__','set_member_status',null,'suspended');
  if v_result->>'ok'<>'true' or v_result->>'status'<>'suspended' then
    raise exception 'TEST FAILED: suspend action: %',v_result;
  end if;

  v_result := spark_ai.manage_workspace_member(
    v_founder_uid,'__founder_member_rpc_test__','set_member_status',null,'active');
  if v_result->>'ok'<>'true' or v_result->>'status'<>'active' then
    raise exception 'TEST FAILED: reactivate action: %',v_result;
  end if;

  v_result := spark_ai.manage_workspace_member(
    v_founder_uid,'__founder_member_rpc_test__','change_member_role','admin',null);
  if v_result->>'ok'<>'true' or v_result->>'role'<>'admin' then
    raise exception 'TEST FAILED: promote action: %',v_result;
  end if;

  v_result := spark_ai.manage_workspace_member(
    v_founder_uid,'__founder_member_rpc_test__','change_member_role','member',null);
  if v_result->>'ok'<>'true' or v_result->>'role'<>'member' then
    raise exception 'TEST FAILED: demote action: %',v_result;
  end if;

  v_result := spark_ai.manage_workspace_member(
    v_founder_uid,v_founder_uid,'remove_member',null,null);
  if v_result->>'ok'<>'false' or v_result->>'code'<>'founder_protected' then
    raise exception 'TEST FAILED: Founder protection: %',v_result;
  end if;

  select count(*) into v_audit_after
    from spark_ai.workspace_audit_log
   where target_uid='__founder_member_rpc_test__';
  if v_audit_after-v_audit_before<>4 then
    raise exception 'TEST FAILED: expected exactly four atomic audit events, found %',v_audit_after-v_audit_before;
  end if;

  v_result := spark_ai.manage_workspace_member(
    v_founder_uid,'__founder_member_rpc_test__','remove_member',null,null);
  if v_result->>'ok'<>'true' or v_result->>'removed'<>'true' or v_result->>'accountDeleted'<>'false' then
    raise exception 'TEST FAILED: membership removal semantics: %',v_result;
  end if;

  if exists(select 1 from spark_ai.workspace_members where member_uid='__founder_member_rpc_test__') then
    raise exception 'TEST FAILED: workspace membership was not removed.';
  end if;

  if not exists(select 1 from spark_ai.workspace_members where member_uid='__founder_admin_rpc_test__' and role='admin' and status='active') then
    raise exception 'TEST FAILED: denied Administrator action changed the test account.';
  end if;
end;
$test$;

reset role;
rollback;
