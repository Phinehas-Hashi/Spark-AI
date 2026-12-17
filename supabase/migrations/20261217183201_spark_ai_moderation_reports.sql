create table if not exists spark_ai.moderation_reports (
  id uuid primary key default gen_random_uuid(),
  workspace_key text not null default 'spark-ai' check (workspace_key = 'spark-ai'),
  reporter_uid text not null check (char_length(reporter_uid) between 1 and 128),
  category text not null check (category in ('harassment','hate_or_discrimination','sexual_content','violence','self_harm','privacy','spam_or_abuse','misinformation','other')),
  source_type text not null check (source_type in ('assistant_response','ai_studio_output','agent_output','other')),
  source_label text check (source_label is null or char_length(source_label) <= 160),
  reported_excerpt text check (reported_excerpt is null or char_length(reported_excerpt) <= 5000),
  description text not null check (char_length(btrim(description)) between 10 and 3000),
  related_conversation_id uuid,
  status text not null default 'submitted' check (status in ('submitted','in_review','needs_information','escalated_to_founder','resolved','dismissed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  closed_at timestamptz
);
create index if not exists moderation_reports_queue_idx on spark_ai.moderation_reports(workspace_key,status,created_at asc);
create index if not exists moderation_reports_reporter_idx on spark_ai.moderation_reports(workspace_key,reporter_uid,created_at desc);
create table if not exists spark_ai.moderation_report_events (
  id uuid primary key default gen_random_uuid(),
  workspace_key text not null default 'spark-ai' check (workspace_key = 'spark-ai'),
  report_id uuid not null references spark_ai.moderation_reports(id) on delete cascade,
  actor_uid text not null check (char_length(actor_uid) between 1 and 128),
  actor_role text not null check (actor_role in ('member','admin','founder','system')),
  event_type text not null check (event_type in ('submitted','review_started','information_requested','escalated','resolved','dismissed','internal_note')),
  from_status text check (from_status is null or from_status in ('submitted','in_review','needs_information','escalated_to_founder','resolved','dismissed')),
  to_status text check (to_status is null or to_status in ('submitted','in_review','needs_information','escalated_to_founder','resolved','dismissed')),
  note text check (note is null or char_length(note) <= 2000),
  metadata jsonb not null default '{}'::jsonb check (pg_column_size(metadata) <= 4096),
  created_at timestamptz not null default now()
);
create index if not exists moderation_report_events_report_idx on spark_ai.moderation_report_events(workspace_key,report_id,created_at asc);
alter table spark_ai.moderation_reports enable row level security;
alter table spark_ai.moderation_report_events enable row level security;
revoke all on spark_ai.moderation_reports,spark_ai.moderation_report_events from public,anon,authenticated;
grant all on spark_ai.moderation_reports,spark_ai.moderation_report_events to service_role;