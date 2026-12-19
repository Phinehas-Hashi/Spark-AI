-- Spark AI administrator invitations and workspace administration.
CREATE TABLE IF NOT EXISTS spark_ai.workspace_invitations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workspace_key text NOT NULL DEFAULT 'spark-ai' CHECK(workspace_key='spark-ai'),
 email text NOT NULL CHECK(char_length(email) BETWEEN 3 AND 320), role text NOT NULL DEFAULT 'admin' CHECK(role IN('admin','member')),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN('pending','accepted','revoked','expired')), invited_by_uid text NOT NULL,
 expires_at timestamptz NOT NULL DEFAULT(now()+interval '7 days'), accepted_by_uid text, accepted_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS workspace_invitations_one_pending_email ON spark_ai.workspace_invitations(workspace_key,lower(email)) WHERE status='pending';
CREATE INDEX IF NOT EXISTS workspace_invitations_status_created ON spark_ai.workspace_invitations(workspace_key,status,created_at DESC);
ALTER TABLE spark_ai.workspace_invitations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON spark_ai.workspace_invitations FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON spark_ai.workspace_invitations TO service_role;
CREATE OR REPLACE FUNCTION spark_ai.accept_workspace_invitation(p_invitation_id uuid,p_member_uid text,p_email text,p_display_name text DEFAULT '')
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=spark_ai,pg_temp AS $$
DECLARE invitation spark_ai.workspace_invitations%ROWTYPE; inserted_member spark_ai.workspace_members%ROWTYPE;
BEGIN
 SELECT * INTO invitation FROM spark_ai.workspace_invitations WHERE id=p_invitation_id AND workspace_key='spark-ai' AND lower(email)=lower(p_email) AND status='pending' AND expires_at>now() FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('accepted',false,'reason','invitation_unavailable'); END IF;
 IF EXISTS(SELECT 1 FROM spark_ai.workspace_members WHERE workspace_key='spark-ai' AND member_uid=p_member_uid) THEN RETURN jsonb_build_object('accepted',false,'reason','already_a_member'); END IF;
 INSERT INTO spark_ai.workspace_members(workspace_key,member_uid,email,display_name,role,status,invited_by_uid)
 VALUES('spark-ai',p_member_uid,lower(p_email),left(coalesce(p_display_name,''),120),invitation.role,'active',invitation.invited_by_uid) RETURNING * INTO inserted_member;
 UPDATE spark_ai.workspace_invitations SET status='accepted',accepted_by_uid=p_member_uid,accepted_at=now(),updated_at=now() WHERE id=invitation.id;
 INSERT INTO spark_ai.workspace_audit_log(workspace_key,actor_uid,action,target_uid,metadata)
 VALUES('spark-ai',p_member_uid,'invitation_accepted',p_member_uid,jsonb_build_object('invitation_id',invitation.id,'role',invitation.role,'email',lower(p_email)));
 RETURN jsonb_build_object('accepted',true,'member',jsonb_build_object('email',inserted_member.email,'role',inserted_member.role,'status',inserted_member.status));
END; $$;
REVOKE ALL ON FUNCTION spark_ai.accept_workspace_invitation(uuid,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION spark_ai.accept_workspace_invitation(uuid,text,text,text) TO service_role;