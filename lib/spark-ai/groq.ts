import {createOpenAICompatible} from "@ai-sdk/openai-compatible";

export const GROQ_APP_MODEL_ID = "groq/openai/gpt-oss-120b";
export const GROQ_PROVIDER_MODEL_ID = "openai/gpt-oss-120b";
const GROQ_BASE_URL = "https://api.groq.com/openai/v1";

export function createGroqChatModel(modelId: string) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey || modelId !== GROQ_APP_MODEL_ID) return null;
  const provider = createOpenAICompatible({
    name: "groq",
    baseURL: GROQ_BASE_URL,
    apiKey,
    includeUsage: true,
  });
  return provider.chatModel(GROQ_PROVIDER_MODEL_ID);
}

export async function checkGroqModelAvailability(): Promise<{available:boolean;reason?:string}> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return {available:false,reason:"GROQ_API_KEY is not configured for this Preview deployment."};
  if (process.env.GROQ_FREE_PLAN_CONFIRMED !== "true") return {available:false,reason:"Confirm that this Groq organisation is on the Free plan, then set GROQ_FREE_PLAN_CONFIRMED=true for this Preview branch. Groq does not expose billing tier through its model catalogue."};
  try {
    const response = await fetch(GROQ_BASE_URL + "/models", {
      headers: {Authorization:"Bearer " + apiKey},
      cache:"no-store",
      signal:AbortSignal.timeout(8000),
    });
    if (response.status === 401 || response.status === 403) {
      return {available:false,reason:"Groq rejected the configured API key. Check the Preview environment variable."};
    }
    if (!response.ok) return {available:false,reason:"Groq model availability could not be verified. Retry shortly."};
    const catalogue = await response.json() as {data?:Array<{id?:string}>};
    const available = Array.isArray(catalogue.data) && catalogue.data.some(item => item?.id === GROQ_PROVIDER_MODEL_ID);
    return available
      ? {available:true}
      : {available:false,reason:"GPT-OSS 120B is not currently available to this Groq API key."};
  } catch {
    return {available:false,reason:"Groq could not be reached to verify model availability. Retry shortly."};
  }
}
