// Scheduled daily by the Spark AI retention job; all work is authenticated with the stored worker token.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const BUCKET_FALLBACK = "spark-ai-knowledge";
const MAX_BATCH = 50;

function reply(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function getClient() {
  const url = Deno.env.get("SUPABASE_URL");
  let secret: string | null = null;
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    secret = typeof keys.default === "string" ? keys.default : null;
  } catch {}
  secret = secret ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? null;
  if (!url || !secret) throw new Error("Retention service is not configured.");
  const options: Record<string, unknown> = {
    db: { schema: "spark_ai" },
    auth: { autoRefreshToken: false, persistSession: false },
  };
  if (secret.startsWith("sb_secret_")) options.global = { headers: { Authorization: "" } };
  return createClient(url, secret, options as Parameters<typeof createClient>[2]);
}

async function sha256(value: string) {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function constantTimeEqual(left: string, right: string) {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) {
    mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return mismatch === 0;
}

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return reply({ error: "Method not allowed." }, 405);

  const token = request.headers.get("x-spark-ai-retention-token") ?? "";
  if (!/^[0-9a-f]{64}$/.test(token)) return reply({ error: "Unauthorized." }, 401);

  let client;
  try {
    client = getClient();
    const { data: config, error: configError } = await client
      .from("retention_worker_config")
      .select("token_hash")
      .eq("singleton", true)
      .maybeSingle();
    if (configError || !config?.token_hash) throw new Error("Worker configuration is unavailable.");
    const suppliedHash = await sha256(token);
    if (!constantTimeEqual(suppliedHash, config.token_hash)) return reply({ error: "Unauthorized." }, 401);
  } catch (error) {
    console.error("Retention worker authentication failed", error instanceof Error ? error.message : "unknown");
    return reply({ error: "Retention worker is not configured." }, 503);
  }

  const now = new Date().toISOString();
  const { data: expired, error: queryError } = await client
    .from("knowledge_documents")
    .select("id,owner_uid,storage_bucket,storage_path")
    .not("retention_expires_at", "is", null)
    .lte("retention_expires_at", now)
    .in("status", ["uploaded", "processing", "ready", "failed", "deleting"])
    .order("retention_expires_at", { ascending: true })
    .limit(MAX_BATCH);

  if (queryError) {
    console.error("Retention expiry query failed", queryError.message);
    return reply({ error: "Could not load expired documents." }, 500);
  }

  let deleted = 0;
  let failed = 0;
  for (const document of expired ?? []) {
    const bucket = document.storage_bucket || BUCKET_FALLBACK;
    try {
      const { error: markError } = await client.from("knowledge_documents")
        .update({ status: "deleting" })
        .eq("id", document.id)
        .eq("owner_uid", document.owner_uid);
      if (markError) throw markError;

      const { error: storageError } = await client.storage.from(bucket).remove([document.storage_path]);
      if (storageError) throw storageError;

      const { error: deleteError } = await client.from("knowledge_documents")
        .delete()
        .eq("id", document.id)
        .eq("owner_uid", document.owner_uid);
      if (deleteError) throw deleteError;

      const { error: auditError } = await client.from("knowledge_retention_audit").insert({
        document_id: document.id,
        owner_uid: document.owner_uid,
        storage_bucket: bucket,
        storage_path: document.storage_path,
        outcome: "deleted",
        error_message: null,
      });
      if (auditError) console.error("Retention audit insert failed", auditError.message);
      deleted += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown retention deletion error.";
      const { error: auditError } = await client.from("knowledge_retention_audit").insert({
        document_id: document.id,
        owner_uid: document.owner_uid,
        storage_bucket: bucket,
        storage_path: document.storage_path,
        outcome: "failed",
        error_message: message.slice(0, 500),
      });
      if (auditError) console.error("Retention failure audit insert failed", auditError.message);
      console.error("Retention deletion failed", document.id, message);
      failed += 1;
    }
  }


  const verificationCutoff = now;
  const { data: expiredVerificationRequests, error: verificationQueryError } = await client
    .from("verification_requests")
    .select("id,owner_uid")
    .not("retention_expires_at", "is", null)
    .lte("retention_expires_at", verificationCutoff)
    .is("evidence_deleted_at", null)
    .in("status", ["approved", "rejected", "withdrawn"])
    .order("retention_expires_at", { ascending: true })
    .limit(MAX_BATCH);

  let verificationRequestsProcessed = 0;
  let verificationEvidenceDeleted = 0;
  let verificationFailed = 0;
  if (verificationQueryError) {
    console.error("Verification retention query failed", verificationQueryError.message);
    verificationFailed += 1;
  } else {
    for (const verification of expiredVerificationRequests ?? []) {
      let evidence: Array<{ id: string; object_path: string }> = [];
      try {
        const { data, error } = await client.from("verification_evidence")
          .select("id,object_path")
          .eq("request_id", verification.id)
          .eq("owner_uid", verification.owner_uid);
        if (error) throw error;
        evidence = data ?? [];
        const paths = evidence.map((item) => item.object_path);
        if (paths.length) {
          const { error: storageError } = await client.storage
            .from("spark-ai-verification-evidence")
            .remove(paths);
          if (storageError) throw storageError;
          const { error: deleteError } = await client.from("verification_evidence")
            .delete()
            .eq("request_id", verification.id)
            .eq("owner_uid", verification.owner_uid);
          if (deleteError) throw deleteError;
          const { error: intentDeleteError } = await client.from("verification_upload_intents")
            .delete()
            .eq("request_id", verification.id)
            .eq("owner_uid", verification.owner_uid);
          if (intentDeleteError) throw intentDeleteError;
          for (const item of evidence) {
            const { error: auditError } = await client.from("verification_retention_audit").insert({
              request_id: verification.id,
              owner_uid: verification.owner_uid,
              object_path: item.object_path,
              outcome: "deleted",
              error_message: null,
            });
            if (auditError) console.error("Verification retention audit insert failed", auditError.message);
          }
          verificationEvidenceDeleted += paths.length;
        }
        const { error: markError } = await client.from("verification_requests")
          .update({ evidence_deleted_at: now })
          .eq("id", verification.id)
          .eq("owner_uid", verification.owner_uid)
          .is("evidence_deleted_at", null);
        if (markError) throw markError;
        verificationRequestsProcessed += 1;
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown verification retention error.";
        const auditPath = evidence[0]?.object_path ?? ("request:" + verification.id);
        const { error: auditError } = await client.from("verification_retention_audit").insert({
          request_id: verification.id,
          owner_uid: verification.owner_uid,
          object_path: auditPath,
          outcome: "failed",
          error_message: message.slice(0, 500),
        });
        if (auditError) console.error("Verification retention failure audit insert failed", auditError.message);
        console.error("Verification evidence retention failed", verification.id, message);
        verificationFailed += 1;
      }
    }
  }

  const orphanCutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data: orphanUploads, error: orphanQueryError } = await client
    .from("verification_upload_intents")
    .select("id,request_id,owner_uid,object_path")
    .eq("status", "issued")
    .lte("created_at", orphanCutoff)
    .order("created_at", { ascending: true })
    .limit(MAX_BATCH);

  let orphanUploadsExpired = 0;
  if (orphanQueryError) {
    console.error("Verification upload cleanup query failed", orphanQueryError.message);
    verificationFailed += 1;
  } else {
    for (const intent of orphanUploads ?? []) {
      try {
        const { data: registered, error: registeredError } = await client.from("verification_evidence")
          .select("id")
          .eq("object_path", intent.object_path)
          .maybeSingle();
        if (registeredError) throw registeredError;
        if (registered) {
          const { error: markConfirmedError } = await client.from("verification_upload_intents")
            .update({ status: "confirmed", confirmed_at: now })
            .eq("id", intent.id)
            .eq("status", "issued");
          if (markConfirmedError) throw markConfirmedError;
          continue;
        }
        const { error: storageError } = await client.storage
          .from("spark-ai-verification-evidence")
          .remove([intent.object_path]);
        if (storageError) throw storageError;
        const { error: updateError } = await client.from("verification_upload_intents")
          .update({ status: "expired" })
          .eq("id", intent.id)
          .eq("status", "issued");
        if (updateError) throw updateError;
        const { error: auditError } = await client.from("verification_retention_audit").insert({
          request_id: intent.request_id,
          owner_uid: intent.owner_uid,
          object_path: intent.object_path,
          outcome: "orphan_expired",
          error_message: null,
        });
        if (auditError) console.error("Orphan upload audit insert failed", auditError.message);
        orphanUploadsExpired += 1;
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown orphan upload cleanup error.";
        const { error: auditError } = await client.from("verification_retention_audit").insert({
          request_id: intent.request_id,
          owner_uid: intent.owner_uid,
          object_path: intent.object_path,
          outcome: "failed",
          error_message: message.slice(0, 500),
        });
        if (auditError) console.error("Orphan upload failure audit insert failed", auditError.message);
        verificationFailed += 1;
      }
    }
  }

  const { data: expiredModerationReports, error: moderationQueryError } = await client
    .from("moderation_reports")
    .select("id")
    .not("retention_expires_at", "is", null)
    .lte("retention_expires_at", now)
    .order("retention_expires_at", { ascending: true })
    .limit(MAX_BATCH);
  let moderationReportsDeleted = 0;
  let moderationReportsFailed = 0;
  if (moderationQueryError) {
    console.error("Moderation retention query failed", moderationQueryError.message);
    moderationReportsFailed += 1;
  } else if ((expiredModerationReports ?? []).length) {
    const ids = (expiredModerationReports ?? []).map((item) => item.id);
    const { error: moderationDeleteError } = await client
      .from("moderation_reports")
      .delete()
      .in("id", ids);
    if (moderationDeleteError) {
      console.error("Moderation report retention deletion failed", moderationDeleteError.message);
      moderationReportsFailed += 1;
    } else {
      // Report events are deleted by the report foreign-key cascade.
      moderationReportsDeleted = ids.length;
    }
  }

  return reply({
    scanned: expired?.length ?? 0,
    deleted,
    failed,
    batchLimit: MAX_BATCH,
    hasMore: (expired?.length ?? 0) === MAX_BATCH,
    verificationRequestsProcessed,
    verificationEvidenceDeleted,
    orphanUploadsExpired,
    verificationFailed,
    moderationReportsDeleted,
    moderationReportsFailed,
    moderationHasMore: (expiredModerationReports?.length ?? 0) === MAX_BATCH,
    checkedAt: now,
  });
});
