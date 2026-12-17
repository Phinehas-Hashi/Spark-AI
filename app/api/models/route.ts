import {gateway} from "ai";
import {requireSparkUser,authErrorResponse} from "@/lib/spark-ai/auth";
import {FREE_CHAT_MODELS,DEFAULT_FREE_CHAT_MODEL,MODEL_DATA_HANDLING_NOTICE} from "@/lib/spark-ai/models";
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
  const catalogue=await gateway.getAvailableModels();
  const models=FREE_CHAT_MODELS.map(model=>{
   const entry=catalogue.models.find(item=>item.id===model.id);
   const pricing=entry?.pricing;
   const zeroPrice=!!pricing&&Number(pricing.input)===0&&Number(pricing.output)===0&&(pricing as {varies_by_provider?:boolean}).varies_by_provider!==true;
   const policyAllowed=freeOnly&&allowedIds.includes(model.id);
   const verified=zeroPrice&&policyAllowed;
   return {...model,priceStatus:verified?"verified-zero":"blocked",blockReason:!policyAllowed?"Not currently enabled by the workspace model policy.":!zeroPrice?"Live zero input/output pricing could not be verified.":undefined,pricingVerifiedAt:new Date().toISOString(),inputPrice:pricing?.input??null,outputPrice:pricing?.output??null};
  });
  const defaultModel=models.find(model=>model.id===DEFAULT_FREE_CHAT_MODEL&&model.priceStatus==="verified-zero")?.id??models.find(model=>model.priceStatus==="verified-zero")?.id??DEFAULT_FREE_CHAT_MODEL;
  return Response.json({models,defaultModel,allowedModelIds:allowedIds,pricingPolicy:"zero-listed-price-only",catalogueCheckedAt:new Date().toISOString(),providerNotice:MODEL_DATA_HANDLING_NOTICE+" These providers are currently suitable only for non-sensitive preview evaluation; production suitability requires separate provider-policy approval."},{headers:{"Cache-Control":"private,no-store"}});
 }catch(e){
  if(e instanceof Error&&e.message.includes("AI Gateway"))return Response.json({error:"Live model pricing could not be verified. All models are blocked until the catalogue is available."},{status:503,headers:{"Cache-Control":"private,no-store"}});
  return authErrorResponse(e);
 }
}
