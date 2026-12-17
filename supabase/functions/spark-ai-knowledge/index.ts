import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@6.1.0";
import { getDocument } from "npm:pdfjs-dist@4.10.38/legacy/build/pdf.mjs";
import mammoth from "npm:mammoth@1.9.0";

const FIREBASE_PROJECT_ID = "spark-stack-academy-ssa";
const BUCKET = "spark-ai-knowledge";
const MAX_BYTES = 20 * 1024 * 1024;
const MAX_OCR_PAGES = 20;
const MIN_OCR_CHARACTERS = 3;
const MAX_OCR_PAGE_CHARACTERS = 12_000;
const MAX_OCR_TOTAL_CHARACTERS = 160_000;
const ALLOWED = new Set([
  "application/pdf",
  "text/plain",
  "text/markdown",
  "text/csv",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);
const issuer = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
const jwks = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
  "Content-Type": "application/json",
};

function reply(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: cors });
}

async function getUid(request: Request): Promise<string | null> {
  const match = /^Bearer ([A-Za-z0-9._~-]+)$/.exec(request.headers.get("authorization") ?? "");
  if (!match) return null;
  try {
    const { payload } = await jwtVerify(match[1], jwks, {
      issuer,
      audience: FIREBASE_PROJECT_ID,
      algorithms: ["RS256"],
      clockTolerance: 5,
    });
    return typeof payload.sub === "string" && payload.sub.length > 0 && payload.sub.length <= 128
      ? payload.sub
      : null;
  } catch {
    return null;
  }
}

function getClient() {
  const url = Deno.env.get("SUPABASE_URL");
  let secret: string | null = null;
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    secret = typeof keys.default === "string" ? keys.default : null;
  } catch {}
  secret = secret ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? null;
  if (!url || !secret) throw new Error("Knowledge service is not configured.");
  const options: Record<string, unknown> = {
    db: { schema: "spark_ai" },
    auth: { autoRefreshToken: false, persistSession: false },
  };
  if (secret.startsWith("sb_secret_")) options.global = { headers: { Authorization: "" } };
  return createClient(url, secret, options as Parameters<typeof createClient>[2]);
}

function cleanText(value: string) {
  return value.replace(/\u0000/g, "").replace(/\r\n?/g, "\n").replace(/[\t ]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

function parseOcrPages(value: FormDataEntryValue | null): Array<{ page: number; text: string }> {
  if (value === null || value === "") return [];
  if (typeof value !== "string" || value.length > 180_000) throw new Error("OCR text exceeds the upload limit.");
  let parsed: unknown;
  try { parsed = JSON.parse(value); } catch { throw new Error("OCR page data is invalid."); }
  if (!Array.isArray(parsed) || parsed.length > MAX_OCR_PAGES) throw new Error("OCR supports up to 20 scanned pages per document.");
  let total = 0;
  return parsed.map((entry) => {
    if (!entry || typeof entry !== "object") throw new Error("OCR page data is invalid.");
    const item = entry as Record<string, unknown>;
    if (!Number.isInteger(item.page) || Number(item.page) < 1 || typeof item.text !== "string") {
      throw new Error("OCR page data is invalid.");
    }
    const text = cleanText(item.text);
    if (text.length > MAX_OCR_PAGE_CHARACTERS) throw new Error("OCR text on a page exceeds the supported limit.");
    total += text.length;
    if (total > MAX_OCR_TOTAL_CHARACTERS) throw new Error("OCR text exceeds the document limit.");
    return { page: Number(item.page), text };
  });
}

async function extractText(bytes: Uint8Array, mime: string, ocrPages: Array<{ page: number; text: string }>) {
  if (mime === "application/pdf") {
    const pdf = await getDocument({ data: bytes, useSystemFonts: true, isEvalSupported: false }).promise;
    try {
      const pages: Array<{ text: string; page: number | null }> = [];
      const selectablePages = new Set<number>();
      for (let pageNo = 1; pageNo <= pdf.numPages; pageNo++) {
        const page = await pdf.getPage(pageNo);
        const content = await page.getTextContent();
        const text = cleanText(content.items.map((item) => ("str" in item ? item.str : "")).join(" "));
        if (text) {
          pages.push({ text, page: pageNo });
          if (text.length >= 20) selectablePages.add(pageNo);
        }
      }
      const ocrPageNumbers = new Set(ocrPages.map((item) => item.page));
      for (let index = pages.length - 1; index >= 0; index -= 1) {
        if (pages[index].page !== null && ocrPageNumbers.has(pages[index].page as number)) pages.splice(index, 1);
      }
      for (const ocr of ocrPages) {
        if (ocr.page > pdf.numPages) throw new Error("OCR page reference is outside this PDF.");
        if (selectablePages.has(ocr.page)) continue;
        if (ocr.text.length >= MIN_OCR_CHARACTERS) pages.push({ text: ocr.text, page: ocr.page });
      }
      pages.sort((a, b) => (a.page ?? 0) - (b.page ?? 0));
      return pages;
    } finally {
      await pdf.destroy();
    }
  }
  if (ocrPages.length) throw new Error("OCR text is only accepted for PDF files.");
  if (mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
    const arrayBuffer = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(arrayBuffer).set(bytes);
    const result = await mammoth.extractRawText({ arrayBuffer });
    const text = cleanText(result.value ?? "");
    return text ? [{ text, page: null as number | null }] : [];
  }
  const text = cleanText(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  return text ? [{ text, page: null as number | null }] : [];
}

function splitChunks(text: string, page: number | null) {
  const chunks: Array<{ content: string; page_number: number | null; chunk_index: number }> = [];
  const max = 1200;
  const overlap = 160;
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + max, text.length);
    if (end < text.length) {
      const boundary = Math.max(text.lastIndexOf("\n", end), text.lastIndexOf(". ", end), text.lastIndexOf(" ", end));
      if (boundary > start + Math.floor(max * 0.55)) end = boundary + 1;
    }
    const content = text.slice(start, end).trim();
    if (content) chunks.push({ content, page_number: page, chunk_index: chunks.length });
    if (end >= text.length) break;
    start = Math.max(start + 1, end - overlap);
  }
  return chunks;
}

function safeFilename(name: string) {
  return name.normalize("NFKC").replace(/[^\p{L}\p{N}._-]+/gu, "_").replace(/^\.+/, "").slice(0, 180) || "document";
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (request.method !== "POST") return reply({ error: "Method not allowed." }, 405);
  const uid = await getUid(request);
  if (!uid) return reply({ error: "Your session has expired. Sign in again." }, 401);

  let client;
  try {
    client = getClient();
  } catch {
    return reply({ error: "Knowledge service is not configured." }, 503);
  }

  const url = new URL(request.url);
  const action = url.searchParams.get("action") ?? "";
  try {
    const { data: member, error: memberError } = await client.schema("spark_ai").from("workspace_members").select("role").eq("workspace_key", "spark-ai").eq("member_uid", uid).maybeSingle();
    if (memberError) throw memberError;
    if (member?.role === "founder" || member?.role === "admin") return reply({ error: "This account must use its dedicated private portal. User Portal Knowledge Base access is restricted to Standard and Premium accounts." }, 403);
    if (action === "upload") {
      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof File)) return reply({ error: "Choose a document to upload." }, 400);
      const mime = file.type || "application/octet-stream";
      if (!ALLOWED.has(mime)) return reply({ error: "Supported formats: PDF, DOCX, TXT, Markdown and CSV." }, 415);
      if (file.size <= 0 || file.size > MAX_BYTES) return reply({ error: "Files must be between 1 byte and 20 MB." }, 413);
      const ocrPages = parseOcrPages(form.get("ocrPages"));
      if (ocrPages.length && mime !== "application/pdf") return reply({ error: "OCR text is only accepted for PDF files." }, 400);
      const bytes = new Uint8Array(await file.arrayBuffer());
      const id = crypto.randomUUID();
      const filename = safeFilename(file.name);
      const storagePath = `${uid}/${id}/${filename}`;
      const titleInput = form.get("title");
      const title = typeof titleInput === "string" && titleInput.trim()
        ? titleInput.trim().slice(0, 180)
        : file.name.replace(/\.[^.]+$/, "").slice(0, 180) || "Untitled document";

      const { data: document, error: insertError } = await client.schema("spark_ai").from("knowledge_documents").insert({
        id,
        owner_uid: uid,
        title,
        original_filename: file.name.slice(0, 255),
        storage_bucket: BUCKET,
        storage_path: storagePath,
        mime_type: mime,
        file_size_bytes: file.size,
        status: "uploaded",
      }).select("id,title,original_filename,status,created_at").single();
      if (insertError) throw insertError;

      const { error: uploadError } = await client.storage.from(BUCKET).upload(storagePath, bytes, {
        contentType: mime,
        upsert: false,
      });
      if (uploadError) {
        await client.schema("spark_ai").from("knowledge_documents").delete().eq("id", id).eq("owner_uid", uid);
        throw uploadError;
      }

      await client.schema("spark_ai").from("knowledge_documents").update({ status: "processing" }).eq("id", id).eq("owner_uid", uid);
      try {
        const pages = await extractText(bytes, mime, ocrPages);
        const textLength = pages.reduce((sum, page) => sum + page.text.length, 0);
        if (!textLength) throw new Error("No readable text was found. This PDF may be blank or its scanned pages may not have produced readable OCR text.");
        const chunks: Array<Record<string, unknown>> = [];
        for (const page of pages) {
          for (const chunk of splitChunks(page.text, page.page)) {
            chunks.push({
              document_id: id,
              owner_uid: uid,
              chunk_index: chunks.length,
              content: chunk.content,
              page_number: chunk.page_number,
              source_metadata: { filename: file.name, extraction: ocrPages.some((item) => item.page === page.page) ? "ocr" : "text" },
            });
          }
        }
        for (let offset = 0; offset < chunks.length; offset += 100) {
          const { error } = await client.schema("spark_ai").from("knowledge_chunks").insert(chunks.slice(offset, offset + 100));
          if (error) throw error;
        }
        const { data: ready, error: readyError } = await client.schema("spark_ai").from("knowledge_documents").update({
          status: "ready",
          extracted_characters: textLength,
          chunk_count: chunks.length,
          processed_at: new Date().toISOString(),
          error_code: null,
          error_message: null,
        }).eq("id", id).eq("owner_uid", uid).select("id,title,original_filename,mime_type,file_size_bytes,status,chunk_count,extracted_characters,created_at,processed_at,retention_expires_at").single();
        if (readyError) throw readyError;
        return reply({ document: ready }, 201);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Document extraction failed.";
        await client.schema("spark_ai").from("knowledge_chunks").delete().eq("document_id", id).eq("owner_uid", uid);
        await client.schema("spark_ai").from("knowledge_documents").update({
          status: "failed",
          error_code: "extraction_failed",
          error_message: message.slice(0, 500),
        }).eq("id", id).eq("owner_uid", uid);
        return reply({ error: message, documentId: id }, 422);
      }
    }

    const raw = await request.text();
    if (raw.length > (action === "embedding-save" ? 180_000 : 12_000)) return reply({ error: "Request is too large." }, 413);
    let body: Record<string, unknown> = {};
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return reply({ error: "Invalid request." }, 400);
        body = parsed as Record<string, unknown>;
      } catch {
        return reply({ error: "Invalid JSON request." }, 400);
      }
    }

    if (action === "list") {
      const { data, error } = await client.schema("spark_ai").from("knowledge_documents")
        .select("id,title,original_filename,mime_type,file_size_bytes,status,chunk_count,extracted_characters,created_at,processed_at,retention_expires_at,error_message")
        .eq("owner_uid", uid).order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return reply({ documents: data ?? [] });
    }

    if (action === "embedding-pending") {
      const documentId = typeof body.documentId === "string" ? body.documentId : "";
      if (!/^[0-9a-f-]{36}$/i.test(documentId)) return reply({ error: "Invalid document reference." }, 400);
      const { data: document, error: documentError } = await client.schema("spark_ai").from("knowledge_documents")
        .select("id").eq("id", documentId).eq("owner_uid", uid).eq("status", "ready").maybeSingle();
      if (documentError) throw documentError;
      if (!document) return reply({ error: "Document not found." }, 404);
      const limit = Number.isInteger(body.limit) ? Math.max(1, Math.min(100, Number(body.limit))) : 100;
      const { data, error } = await client.schema("spark_ai").from("knowledge_chunks")
        .select("id,content,chunk_index,page_number")
        .eq("document_id", documentId).eq("owner_uid", uid).is("embedding", null)
        .order("chunk_index", { ascending: true }).limit(limit);
      if (error) throw error;
      return reply({ chunks: data ?? [] });
    }

    if (action === "embedding-save") {
      const documentId = typeof body.documentId === "string" ? body.documentId : "";
      const model = body.model;
      const entries = body.embeddings;
      if (!/^[0-9a-f-]{36}$/i.test(documentId) || model !== "Xenova/all-MiniLM-L6-v2"
        || !Array.isArray(entries) || entries.length < 1 || entries.length > 50) {
        return reply({ error: "Invalid embedding batch." }, 400);
      }
      const { data: document, error: documentError } = await client.schema("spark_ai").from("knowledge_documents")
        .select("id").eq("id", documentId).eq("owner_uid", uid).eq("status", "ready").maybeSingle();
      if (documentError) throw documentError;
      if (!document) return reply({ error: "Document not found." }, 404);
      const seen = new Set<string>();
      const validated = entries.map((entry) => {
        if (!entry || typeof entry !== "object") throw new Error("Invalid embedding item.");
        const item = entry as Record<string, unknown>;
        if (typeof item.chunkId !== "string" || !/^[0-9a-f-]{36}$/i.test(item.chunkId)
          || seen.has(item.chunkId) || !Array.isArray(item.vector) || item.vector.length !== 384
          || item.vector.some((value) => typeof value !== "number" || !Number.isFinite(value) || Math.abs(value) > 1.01)) {
          throw new Error("Embedding vectors must contain 384 finite normalized values.");
        }
        seen.add(item.chunkId);
        return { chunkId: item.chunkId, vector: item.vector as number[] };
      });
      let saved = 0;
      for (let offset = 0; offset < validated.length; offset += 10) {
        const batch = validated.slice(offset, offset + 10);
        const results = await Promise.all(batch.map(async (item) => {
          const vector = `[${item.vector.join(",")}]`;
          const { data, error } = await client.schema("spark_ai").from("knowledge_chunks")
            .update({ embedding: vector, embedding_model: model })
            .eq("id", item.chunkId).eq("document_id", documentId).eq("owner_uid", uid)
            .select("id").maybeSingle();
          if (error) throw error;
          if (!data) throw new Error("An embedding chunk was not found for this document.");
          return data.id;
        }));
        saved += results.length;
      }
      return reply({ saved });
    }

    if (action === "search") {
      const query = typeof body.query === "string" ? body.query.trim().slice(0, 500) : "";
      if (query.length < 2) return reply({ error: "Enter at least two characters to search." }, 400);
      const limit = Number.isInteger(body.limit) ? Number(body.limit) : 8;
      const rawEmbedding = body.embedding;
      let data;
      let error;
      if (Array.isArray(rawEmbedding) && rawEmbedding.length === 384
        && rawEmbedding.every((value) => typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= 1.01)) {
        const vector = `[${rawEmbedding.join(",")}]`;
        const hybrid = await client.schema("spark_ai").rpc("search_knowledge_chunks_hybrid", {
          p_owner_uid: uid,
          p_query: query,
          p_query_embedding: vector,
          p_limit: Math.max(1, Math.min(20, limit)),
        });
        data = hybrid.data;
        error = hybrid.error;
      } else {
        const lexical = await client.schema("spark_ai").rpc("search_knowledge_chunks", {
          p_owner_uid: uid,
          p_query: query,
          p_limit: Math.max(1, Math.min(20, limit)),
        });
        data = lexical.data;
        error = lexical.error;
      }
      if (error) throw error;
      return reply({ results: data ?? [] });
    }

    const documentId = typeof body.documentId === "string" ? body.documentId : "";
    if (!/^[0-9a-f-]{36}$/i.test(documentId)) return reply({ error: "Invalid document reference." }, 400);

    if (action === "delete") {
      const { data: doc, error: findError } = await client.schema("spark_ai").from("knowledge_documents")
        .select("id,storage_bucket,storage_path").eq("id", documentId).eq("owner_uid", uid).maybeSingle();
      if (findError) throw findError;
      if (!doc) return reply({ error: "Document not found." }, 404);
      const { error: storageError } = await client.storage.from(doc.storage_bucket).remove([doc.storage_path]);
      if (storageError) throw storageError;
      const { error: deleteError } = await client.schema("spark_ai").from("knowledge_documents").delete().eq("id", documentId).eq("owner_uid", uid);
      if (deleteError) throw deleteError;
      return reply({ deleted: true });
    }

    if (action === "retention") {
      const value = body.retentionExpiresAt;
      let expiresAt: string | null = null;
      if (value !== null) {
        if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) return reply({ error: "Provide a valid retention date or null." }, 400);
        const parsed = new Date(value);
        const now = Date.now();
        if (parsed.getTime() < now || parsed.getTime() > now + 730 * 86400000) return reply({ error: "Retention must be within the next 24 months." }, 400);
        expiresAt = parsed.toISOString();
      }
      const { data, error } = await client.schema("spark_ai").from("knowledge_documents").update({ retention_expires_at: expiresAt })
        .eq("id", documentId).eq("owner_uid", uid)
        .select("id,retention_expires_at").maybeSingle();
      if (error) throw error;
      if (!data) return reply({ error: "Document not found." }, 404);
      return reply({ document: data });
    }

    if (action === "download") {
      const { data: doc, error } = await client.schema("spark_ai").from("knowledge_documents")
        .select("storage_bucket,storage_path,original_filename").eq("id", documentId).eq("owner_uid", uid).maybeSingle();
      if (error) throw error;
      if (!doc) return reply({ error: "Document not found." }, 404);
      const { data: signed, error: signedError } = await client.storage.from(doc.storage_bucket).createSignedUrl(doc.storage_path, 60, { download: doc.original_filename });
      if (signedError) throw signedError;
      return reply({ url: signed.signedUrl, expiresIn: 60 });
    }

    return reply({ error: "Unknown knowledge operation." }, 400);
  } catch (error) {
    console.error("Spark AI Knowledge operation failed", error instanceof Error ? error.message : "unknown");
    return reply({ error: "Spark AI could not complete this knowledge operation." }, 500);
  }
});
