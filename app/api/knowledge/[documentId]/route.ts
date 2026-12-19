import { requireSparkUser, authErrorResponse } from "@/lib/spark-ai/auth";
import { callKnowledge } from "@/lib/supabase/knowledge-server";

export const runtime = "nodejs";

export async function GET(request: Request, context: { params: Promise<{ documentId: string }> }) {
  try {
    await requireSparkUser(request);
    const { documentId } = await context.params;
    const result = await callKnowledge(request, "download", { documentId });
    return Response.json(result.data, { status: result.status });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ documentId: string }> }) {
  try {
    await requireSparkUser(request);
    const { documentId } = await context.params;
    const raw = await request.text();
    if (raw.length > 2000) return Response.json({ error: "Retention request is too large." }, { status: 413 });
    let body: unknown;
    try { body = JSON.parse(raw); } catch { return Response.json({ error: "Invalid JSON request." }, { status: 400 }); }
    const retentionExpiresAt = body && typeof body === "object" && "retentionExpiresAt" in body
      ? (body as { retentionExpiresAt: unknown }).retentionExpiresAt
      : undefined;
    if (retentionExpiresAt !== null && typeof retentionExpiresAt !== "string") {
      return Response.json({ error: "Provide a retention date or null to keep the document until manually deleted." }, { status: 400 });
    }
    const result = await callKnowledge(request, "retention", { documentId, retentionExpiresAt });
    return Response.json(result.data, { status: result.status });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ documentId: string }> }) {
  try {
    await requireSparkUser(request);
    const { documentId } = await context.params;
    const result = await callKnowledge(request, "delete", { documentId });
    return Response.json(result.data, { status: result.status });
  } catch (error) {
    return authErrorResponse(error);
  }
}
