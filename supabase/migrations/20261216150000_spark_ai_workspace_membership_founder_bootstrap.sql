-- Spark AI workspace membership and founder bootstrap foundation.
-- Applied to the isolated Spark AI project only.
CREATE TABLE IF NOT EXISTS spark_ai.workspace_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_key text NOT NULL DEFAULT 'spark-ai' CHECK (workspace_key = 'spark-ai'),
  member_uid text NOT NULL CHECK (char_length(member_uid) BETWEEN 1 AND 128),
  email text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 320),
  display_name text NOT NULL DEFAULT '',
  role text NOT NULL CHECK (role IN ('founder','admin','member')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','invited','suspended')),
  invited_by_uid text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_key, member_uid)
);
CREATE UNIQUE INDEX IF NOT EXISTS workspace_members_one_founder
  ON spark_ai.workspace_members (workspace_key) WHERE role = 'founder';
CREATE INDEX IF NOT EXISTS workspace_members_workspace_role
  ON spark_ai.workspace_members (workspace_key, role, status);
ALTER TABLE spark_ai.workspace_members ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON spark_ai.workspace_members FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON spark_ai.workspace_members TO service_role;

CREATE TABLE IF NOT EXISTS spark_ai.workspace_audit_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  workspace_key text NOT NULL DEFAULT 'spark-ai' CHECK (workspace_key = 'spark-ai'),
  actor_uid text NOT NULL,
  action text NOT NULL CHECK (char_length(action) BETWEEN 1 AND 100),
  target_uid text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(metadata) = 'object' AND octet_length(metadata::text) <= 10000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS workspace_audit_log_created_at
  ON spark_ai.workspace_audit_log (created_at DESC);
CREATE INDEX IF NOT EXISTS workspace_audit_log_actor
  ON spark_ai.workspace_audit_log (actor_uid, created_at DESC);
ALTER TABLE spark_ai.workspace_audit_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON spark_ai.workspace_audit_log FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON spark_ai.workspace_audit_log TO service_role;
GRANT USAGE, SELECT ON SEQUENCE spark_ai.workspace_audit_log_id_seq TO service_role;

-- Secure internal retention-control tables. They remain service-role-only.
ALTER TABLE spark_ai.knowledge_retention_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON spark_ai.knowledge_retention_audit FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON spark_ai.knowledge_retention_audit TO service_role;
GRANT USAGE, SELECT ON SEQUENCE spark_ai.knowledge_retention_audit_id_seq TO service_role;

ALTER TABLE spark_ai.retention_worker_config ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON spark_ai.retention_worker_config FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON spark_ai.retention_worker_config TO service_role;
