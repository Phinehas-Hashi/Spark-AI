import { requireSparkUser, authErrorResponse } from "@/lib/spark-ai/auth";
import { callKnowledge } from "@/lib/supabase/knowledge-server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    await requireSparkUser(request);
    const raw = await request.text();
    if (raw.length > 16_000) return Response.json({ error: "Search request is too large." }, { status: 413 });
    let body: unknown;
    try { body = JSON.parse(raw); } catch { return Response.json({ error: "Invalid JSON request." }, { status: 400 }); }
    const query = body && typeof body === "object" && "query" in body && typeof body.query === "string" ? body.query.trim() : "";
    if (query.length < 2 || query.length > 500) return Response.json({ error: "Enter a search between 2 and 500 characters." }, { status: 400 });
    const embedding = body && typeof body === "object" && "embedding" in body
      ? (body as { embedding?: unknown }).embedding
      : undefined;
    if (embedding !== undefined && (!Array.isArray(embedding) || embedding.length !== 384
      || embedding.some(value => typeof value !== "number" || !Number.isFinite(value) || Math.abs(value) > 1.01))) {
      return Response.json({ error: "Invalid semantic search vector." }, { status: 400 });
    }
    const result = await callKnowledge(request, "search", {
      query,
      limit: 8,
      ...(embedding ? { embedding } : {}),
    });
    return Response.json(result.data, { status: result.status });
  } catch (error) {
    return authErrorResponse(error);
  }
}
