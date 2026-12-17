alter table spark_ai.verification_evidence
  add column if not exists scan_status text not null default 'quarantined',
  add column if not exists scanned_by text,
  add column if not exists scanned_at timestamptz,
  add column if not exists scan_method text;
alter table spark_ai.verification_evidence
  drop constraint if exists verification_evidence_scan_status_check;
alter table spark_ai.verification_evidence
  add constraint verification_evidence_scan_status_check
    check (scan_status in ('quarantined','cleared','rejected'));
alter table spark_ai.verification_evidence
  drop constraint if exists verification_evidence_scan_attestation_check;
alter table spark_ai.verification_evidence
  add constraint verification_evidence_scan_attestation_check
    check (
      (scan_status = 'cleared' and scanned_by is not null and scanned_at is not null and scan_method = 'manual_external')
      or scan_status <> 'cleared'
    );
create index if not exists verification_evidence_scan_status_idx
  on spark_ai.verification_evidence(request_id,scan_status);
