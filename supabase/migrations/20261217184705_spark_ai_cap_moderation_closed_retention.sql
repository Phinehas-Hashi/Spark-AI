update spark_ai.moderation_reports
set retention_expires_at = least(
  coalesce(retention_expires_at, created_at + interval '180 days'),
  closed_at + interval '90 days'
)
where closed_at is not null;
