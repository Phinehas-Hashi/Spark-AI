import {requireSparkUser,authErrorResponse} from "@/lib/spark-ai/auth";
import {FREE_CHAT_MODELS,DEFAULT_FREE_CHAT_MODEL,MODEL_DATA_HANDLING_NOTICE,GROQ_MODEL_ID} from "@/lib/spark-ai/models";
import {checkGroqModelAvailability} from "@/lib/spark-ai/groq";
import {callSparkData} from "@/lib/supabase/server";
export const runtime="nodejs";
export async function GET(request:Request){
 try{
  await requireSparkUser(request);
  const token=request.headers.get("authorization");
  const policy=await callSparkData(token,{action:"get_model_policy"});
  if(!policy.ok)return Response.json({error:"Workspace model policy could not be verified. All models are blocked until policy is available."},{status:503,headers:{"Cache-Control":"private,no-store"}});
  const allowedIds=Array.isArray(policy.data.allowedModelIds)?policy.data.allowedModelIds.filter((id:unknown):id is string=>typeof id==="string"):[];
  const freeOnly=policy.data.pricingPolicy==="free_only"&&policy.data.paidModelsAllowed!==true&&policy.data.paidFallbacksAllowed!==true;
  const groqStatus=await checkGroqModelAvailability();
  const checkedAt=new Date().toISOString();
  const models=FREE_CHAT_MODELS.map(model=>{
   const policyAllowed=freeOnly&&allowedIds.includes(model.id);
   const directProvider=model.id===GROQ_MODEL_ID;
   const available=directProvider&&groqStatus.available&&policyAllowed;
   const blockReason=!policyAllowed
    ?"Not currently enabled by the workspace model policy."
    :!directProvider
     ?"Direct provider integration is not configured. AI Gateway routing has been removed; this model remains unavailable until a verified direct connection is added."
     :!groqStatus.available
      ?groqStatus.reason
      :undefined;
   return {...model,priceStatus:available?"available-free-tier":"blocked",blockReason,pricingVerifiedAt:checkedAt,inputPrice:null,outputPrice:null};
  });
  const defaultModel=models.find(model=>model.id===DEFAULT_FREE_CHAT_MODEL&&model.priceStatus==="available-free-tier")?.id??DEFAULT_FREE_CHAT_MODEL;
  return Response.json({models,defaultModel,allowedModelIds:allowedIds,pricingPolicy:"groq-free-tier-only",catalogueCheckedAt:checkedAt,providerNotice:MODEL_DATA_HANDLING_NOTICE},{headers:{"Cache-Control":"private,no-store"}});
 }catch(e){return authErrorResponse(e)}
}
