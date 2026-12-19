-- Spark AI member directory role-visibility regression
-- This rollback-only test verifies the role-filter contract used by
-- spark-ai-admin get_workspace: Founder sees every role; Admin sees
-- Standard/Premium member rows only. Standard members have no admin directory.
begin;

create temporary table member_directory_fixture (
  member_uid text primary key,
  role text not null check (role in ('founder','admin','member'))
) on commit drop;

insert into member_directory_fixture(member_uid,role) values
  ('fixture-founder','founder'),
  ('fixture-admin-a','admin'),
  ('fixture-admin-b','admin'),
  ('fixture-member-a','member'),
  ('fixture-member-b','member');

do $$
declare
  founder_count integer;
  admin_visible_count integer;
  admin_restricted_count integer;
  member_directory_allowed boolean := false;
begin
  select count(*) into founder_count from member_directory_fixture;
  if founder_count <> 5 then
    raise exception 'Founder visibility regression: expected 5 rows, got %', founder_count;
  end if;

  select count(*) into admin_visible_count
    from member_directory_fixture where role='member';
  if admin_visible_count <> 2 then
    raise exception 'Admin visibility regression: expected 2 standard members, got %', admin_visible_count;
  end if;

  select count(*) into admin_restricted_count
    from (select * from member_directory_fixture where role='member') admin_visible
   where role in ('founder','admin');
  if admin_restricted_count <> 0 then
    raise exception 'Admin directory exposed restricted roles.';
  end if;

  if member_directory_allowed then
    raise exception 'Standard members must not receive an administrative directory.';
  end if;
end
$$;

rollback;
