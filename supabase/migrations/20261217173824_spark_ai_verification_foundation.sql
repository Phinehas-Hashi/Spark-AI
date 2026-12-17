create table if not exists spark_ai.verification_requests (
  id uuid primary key default gen_random_uuid(),
  workspace_key text not null default 'spark-ai' check (workspace_key = 'spark-ai'),
  owner_uid text not null check (char_length(owner_uid) between 1 and 128),
  verification_type text not null check (verification_type in ('identity','professional','institutional')),
  legal_name text not null check (char_length(btrim(legal_name)) between 2 and 160),
  country_code text not null default 'KE' check (country_code ~ '^[A-Z]{2}$'),
  summary text not null check (char_length(btrim(summary)) between 10 and 2000),
  status text not null default 'submitted' check (status in ('submitted','in_review','needs_information','approved','rejected','withdrawn')),
  applicant_note text check (applicant_note is null or char_length(applicant_note) <= 2000),
  reviewer_uid text,
  reviewer_note text check (reviewer_note is null or char_length(reviewer_note) <= 2000),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint verification_review_state_check check (
    (status in ('approved','rejected') and reviewer_uid is not null and reviewed_at is not null)
    or status not in ('approved','rejected')
  )
);
create table if not exists spark_ai.verification_evidence (
  id uuid primary key default gen_random_uuid(),
  workspace_key text not null default 'spark-ai' check (workspace_key = 'spark-ai'),
  request_id uuid not null references spark_ai.verification_requests(id) on delete cascade,
  owner_uid text not null check (char_length(owner_uid) between 1 and 128),
  evidence_type text not null check (evidence_type in ('government_id_front','government_id_back','selfie','professional_certificate','professional_license','institution_registration','institution_letter','other')),
  object_path text not null unique check (char_length(object_path) between 1 and 512),
  original_filename text not null check (char_length(original_filename) between 1 and 180),
  content_type text not null check (content_type in ('application/pdf','image/jpeg','image/png')),
  byte_size bigint not null check (byte_size between 1 and 15728640),
  created_at timestamptz not null default now()
);
create table if not exists spark_ai.verification_events (
  id uuid primary key default gen_random_uuid(),
  workspace_key text not null default 'spark-ai' check (workspace_key = 'spark-ai'),
  request_id uuid not null references spark_ai.verification_requests(id) on delete cascade,
  actor_uid text not null check (char_length(actor_uid) between 1 and 128),
  actor_role text not null check (actor_role in ('member','admin','founder','system')),
  event_type text not null check (event_type in ('submitted','evidence_added','review_started','information_requested','resubmitted','approved','rejected','withdrawn')),
  from_status text check (from_status is null or from_status in ('submitted','in_review','needs_information','approved','rejected','withdrawn')),
  to_status text check (to_status is null or to_status in ('submitted','in_review','needs_information','approved','rejected','withdrawn')),
  metadata jsonb not null default '{}'::jsonb check (pg_column_size(metadata) <= 4096),
  created_at timestamptz not null default now()
);
create index if not exists verification_requests_owner_activity_idx
  on spark_ai.verification_requests(workspace_key,owner_uid,updated_at desc);
create index if not exists verification_requests_admin_queue_idx
  on spark_ai.verification_requests(workspace_key,status,submitted_at asc);
create unique index if not exists verification_requests_one_active_type_idx
  on spark_ai.verification_requests(workspace_key,owner_uid,verification_type)
  where status in ('submitted','in_review','needs_information');
create index if not exists verification_evidence_request_idx
  on spark_ai.verification_evidence(workspace_key,request_id,created_at);
create index if not exists verification_events_request_idx
  on spark_ai.verification_events(workspace_key,request_id,created_at);
alter table spark_ai.verification_requests enable row level security;
alter table spark_ai.verification_evidence enable row level security;
alter table spark_ai.verification_events enable row level security;
revoke all on spark_ai.verification_requests,spark_ai.verification_evidence,spark_ai.verification_events from public,anon,authenticated;
grant all on spark_ai.verification_requests,spark_ai.verification_evidence,spark_ai.verification_events to service_role;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('spark-ai-verification-evidence','spark-ai-verification-evidence',false,15728640,array['application/pdf','image/jpeg','image/png'])
on conflict (id) do update set public=false,file_size_limit=15728640,allowed_mime_types=array['application/pdf','image/jpeg','image/png'];