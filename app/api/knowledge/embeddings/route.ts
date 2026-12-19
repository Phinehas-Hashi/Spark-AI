import { requireSparkUser, authErrorResponse } from "@/lib/spark-ai/auth";
import { callKnowledge } from "@/lib/supabase/knowledge-server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    await requireSparkUser(request);
    const raw = await request.text();
    if (raw.length > 180_000) return Response.json({ error: "Embedding request is too large." }, { status: 413 });
    let body: unknown;
    try { body = JSON.parse(raw); } catch { return Response.json({ error: "Invalid JSON request." }, { status: 400 }); }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return Response.json({ error: "Invalid embedding request." }, { status: 400 });
    }
    const value = body as Record<string, unknown>;
    const documentId = typeof value.documentId === "string" ? value.documentId : "";
    if (!/^[0-9a-f-]{36}$/i.test(documentId)) {
      return Response.json({ error: "Invalid document reference." }, { status: 400 });
    }

    if (value.action === "pending") {
      const result = await callKnowledge(request, "embedding-pending", { documentId, limit: 100 });
      return Response.json(result.data, { status: result.status });
    }

    if (value.action === "save") {
      if (value.model !== "Xenova/all-MiniLM-L6-v2" || !Array.isArray(value.embeddings) || value.embeddings.length < 1 || value.embeddings.length > 50) {
        return Response.json({ error: "Invalid embedding batch." }, { status: 400 });
      }
      for (const item of value.embeddings) {
        if (!item || typeof item !== "object") return Response.json({ error: "Invalid embedding item." }, { status: 400 });
        const entry = item as Record<string, unknown>;
        if (typeof entry.chunkId !== "string" || !/^[0-9a-f-]{36}$/i.test(entry.chunkId)
          || !Array.isArray(entry.vector) || entry.vector.length !== 384
          || entry.vector.some(component => typeof component !== "number" || !Number.isFinite(component) || Math.abs(component) > 1.01)) {
          return Response.json({ error: "Embedding vectors must contain 384 finite normalized values." }, { status: 400 });
        }
      }
      const result = await callKnowledge(request, "embedding-save", {
        documentId,
        model: value.model,
        embeddings: value.embeddings,
      });
      return Response.json(result.data, { status: result.status });
    }

    return Response.json({ error: "Unknown embedding operation." }, { status: 400 });
  } catch (error) {
    return authErrorResponse(error);
  }
}
