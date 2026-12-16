import { convertToModelMessages, streamText, type UIMessage } from "ai";

export const runtime = "nodejs";
export const maxDuration = 30;

const json = (message: string, status: number) =>
  Response.json({ error: message }, { status });

export async function POST(request: Request) {
  if (process.env.SPARK_AI_CHAT_ENABLED !== "true") {
    return json("Spark AI chat is not enabled yet. Complete account security setup first.", 503);
  }

  const model = process.env.SPARK_AI_DEFAULT_MODEL?.trim();
  if (!model) {
    return json("The default AI model has not been configured.", 503);
  }

  if (!process.env.AI_GATEWAY_API_KEY && !request.headers.get("x-vercel-oidc-token")) {
    return json("AI Gateway credentials are not configured for this environment.", 503);
  }

  let messages: UIMessage[];
  try {
    const body: unknown = await request.json();
    if (
      typeof body !== "object" ||
      body === null ||
      !("messages" in body) ||
      !Array.isArray(body.messages)
    ) {
      return json("Invalid chat request.", 400);
    }

    messages = body.messages as UIMessage[];
    if (messages.length === 0 || messages.length > 30) {
      return json("A conversation must contain between 1 and 30 messages per request.", 400);
    }

    const textSize = messages.reduce((total, message) => {
      if (!message || !Array.isArray(message.parts)) return total + 1_000_000;
      return total + message.parts.reduce((partTotal, part) => {
        return part && part.type === "text" && typeof part.text === "string"
          ? partTotal + part.text.length
          : partTotal;
      }, 0);
    }, 0);

    if (textSize > 40_000) {
      return json("This conversation is too large. Start a new conversation to continue.", 413);
    }
  } catch {
    return json("The request body must contain valid JSON.", 400);
  }

  try {
    const result = streamText({
      model,
      instructions:
        "You are Spark AI, the assistant in Spark Stack International Tech Firm's workspace. " +
        "Be accurate, clear, practical, and transparent about uncertainty. Do not claim to have " +
        "performed actions or accessed data unless a connected tool actually did so.",
      messages: await convertToModelMessages(messages),
      abortSignal: request.signal,
      maxOutputTokens: 2048,
    });

    return result.toUIMessageStreamResponse();
  } catch {
    return json("Spark AI could not start this response. Check the configured model and provider access.", 502);
  }
}
