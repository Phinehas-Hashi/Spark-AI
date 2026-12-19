alter table spark_ai.verification_requests
  add column if not exists retention_expires_at timestamptz,
  add column if not exists evidence_deleted_at timestamptz;

create table if not exists spark_ai.verification_upload_intents (
  id uuid primary key default gen_random_uuid(),
  workspace_key text not null default 'spark-ai' check (workspace_key = 'spark-ai'),
  request_id uuid not null references spark_ai.verification_requests(id) on delete cascade,
  owner_uid text not null check (char_length(owner_uid) between 1 and 128),
  object_path text not null unique check (char_length(object_path) between 1 and 512),
  evidence_type text not null check (evidence_type in ('government_id_front','government_id_back','selfie','professional_certificate','professional_license','institution_registration','institution_letter','other')),
  original_filename text not null check (char_length(original_filename) between 1 and 180),
  content_type text not null check (content_type in ('application/pdf','image/jpeg','image/png')),
  declared_byte_size bigint not null check (declared_byte_size between 1 and 15728640),
  status text not null default 'issued' check (status in ('issued','confirmed','expired','rejected')),
  created_at timestamptz not null default now(),
  confirmed_at timestamptz
);

create index if not exists verification_upload_intents_owner_recent_idx
  on spark_ai.verification_upload_intents(workspace_key,owner_uid,created_at desc);
create index if not exists verification_upload_intents_orphan_idx
  on spark_ai.verification_upload_intents(created_at)
  where status = 'issued';
create index if not exists verification_requests_retention_idx
  on spark_ai.verification_requests(retention_expires_at)
  where retention_expires_at is not null and evidence_deleted_at is null;

create table if not exists spark_ai.verification_retention_audit (
  id bigint generated always as identity primary key,
  request_id uuid,
  owner_uid text not null check (char_length(owner_uid) between 1 and 128),
  object_path text not null check (char_length(object_path) between 1 and 512),
  attempted_at timestamptz not null default now(),
  outcome text not null check (outcome in ('deleted','failed','orphan_expired')),
  error_message text check (error_message is null or char_length(error_message) <= 500)
);

alter table spark_ai.verification_upload_intents enable row level security;
alter table spark_ai.verification_retention_audit enable row level security;
revoke all on spark_ai.verification_upload_intents,spark_ai.verification_retention_audit from public,anon,authenticated;
grant all on spark_ai.verification_upload_intents,spark_ai.verification_retention_audit to service_role;
