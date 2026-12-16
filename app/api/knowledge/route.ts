import { requireSparkUser, authErrorResponse } from "@/lib/spark-ai/auth";
import { callKnowledge } from "@/lib/supabase/knowledge-server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    await requireSparkUser(request);
    const result = await callKnowledge(request, "list");
    return Response.json(result.data, { status: result.status });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    await requireSparkUser(request);
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return Response.json({ error: "Choose a document to upload." }, { status: 400 });
    if (file.size > 20 * 1024 * 1024) return Response.json({ error: "Files must be 20 MB or smaller." }, { status: 413 });
    const title = form.get("title");
    const result = await callKnowledge(request, "upload", { title: typeof title === "string" ? title : undefined }, file);
    return Response.json(result.data, { status: result.status });
  } catch (error) {
    return authErrorResponse(error);
  }
}
