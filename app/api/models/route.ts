import {requireSparkUser,authErrorResponse} from "@/lib/spark-ai/auth";
import {FREE_CHAT_MODELS,DEFAULT_FREE_CHAT_MODEL} from "@/lib/spark-ai/models";
export const runtime="nodejs";
export async function GET(request:Request){
 try{await requireSparkUser(request);return Response.json({models:FREE_CHAT_MODELS,defaultModel:DEFAULT_FREE_CHAT_MODEL,pricingPolicy:"zero-listed-price-only",providerNotice:"Free provider services may retain prompts and outputs or use them to improve models. Do not submit passwords, payment credentials or sensitive account information."},{headers:{"Cache-Control":"public,max-age=300"}})}
 catch(e){return authErrorResponse(e)}
}
