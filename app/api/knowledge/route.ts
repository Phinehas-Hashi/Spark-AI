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
    const ocrPages = form.get("ocrPages");
    if (ocrPages !== null && (typeof ocrPages !== "string" || ocrPages.length > 180_000)) {
      return Response.json({ error: "OCR text exceeds the upload limit." }, { status: 413 });
    }
    if (ocrPages && file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      return Response.json({ error: "OCR text is only accepted for PDF files." }, { status: 400 });
    }
    const result = await callKnowledge(
      request,
      "upload",
      {
        title: typeof title === "string" ? title : undefined,
        ocrPages: typeof ocrPages === "string" ? ocrPages : undefined,
      },
      file,
    );
    return Response.json(result.data, { status: result.status });
  } catch (error) {
    return authErrorResponse(error);
  }
}
