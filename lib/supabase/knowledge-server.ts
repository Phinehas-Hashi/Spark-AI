import "server-only";

type KnowledgeResult = { ok: boolean; status: number; data: Record<string, unknown> };

export async function callKnowledge(
  request: Request,
  action: string,
  payload?: Record<string, unknown>,
  file?: File,
): Promise<KnowledgeResult> {
  const url = process.env.SPARK_AI_KB_SUPABASE_URL;
  const key = process.env.SPARK_AI_KB_SUPABASE_PUBLISHABLE_KEY;
  const authorization = request.headers.get("authorization");
  if (!url || !key) {
    return { ok: false, status: 503, data: { error: "Knowledge Base preview service is not configured." } };
  }
  if (!authorization?.startsWith("Bearer ")) {
    return { ok: false, status: 401, data: { error: "Sign in to continue." } };
  }

  const headers: Record<string, string> = { apikey: key, Authorization: authorization };
  let body: BodyInit | undefined;
  if (file) {
    const form = new FormData();
    form.append("file", file, file.name);
    if (typeof payload?.title === "string") form.append("title", payload.title);
    if (typeof payload?.ocrPages === "string") form.append("ocrPages", payload.ocrPages);
    body = form;
  } else if (payload) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(payload);
  }

  try {
    const response = await fetch(`${url.replace(/\/$/, "")}/functions/v1/spark-ai-knowledge?action=${encodeURIComponent(action)}`, {
      method: "POST",
      headers,
      body,
      cache: "no-store",
    });
    let data: Record<string, unknown> = {};
    try {
      const parsed = await response.json();
      if (parsed && typeof parsed === "object") data = parsed as Record<string, unknown>;
    } catch {}
    return { ok: response.ok, status: response.status, data };
  } catch {
    return { ok: false, status: 503, data: { error: "Knowledge Base service could not be reached." } };
  }
}
