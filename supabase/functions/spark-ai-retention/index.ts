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

  return reply({
    scanned: expired?.length ?? 0,
    deleted,
    failed,
    batchLimit: MAX_BATCH,
    hasMore: (expired?.length ?? 0) === MAX_BATCH,
    checkedAt: now,
  });
});
