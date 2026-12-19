-- Immutable workflow version snapshots for Spark AI.
create table if not exists spark_ai.workflow_versions (
 id uuid primary key default gen_random_uuid(),
 owner_uid text not null,
 workflow_id uuid not null references spark_ai.workflow_definitions(id) on delete cascade,
 version integer not null check(version>0),
 name text not null check(char_length(name) between 1 and 120),
 description text not null default '' check(char_length(description)<=2000),
 definition jsonb not null check(jsonb_typeof(definition)='object' and octet_length(definition::text)<=100000),
 created_at timestamptz not null default now(),
 unique(workflow_id,version)
);
create index if not exists workflow_versions_owner_workflow_version_idx on spark_ai.workflow_versions(owner_uid,workflow_id,version desc);
alter table spark_ai.workflow_versions enable row level security;
revoke all on spark_ai.workflow_versions from public,anon,authenticated;
grant select,insert on spark_ai.workflow_versions to service_role;
insert into spark_ai.workflow_versions(owner_uid,workflow_id,version,name,description,definition,created_at)
select owner_uid,id,version,name,description,definition,updated_at
from spark_ai.workflow_definitions
on conflict(workflow_id,version) do nothing;
