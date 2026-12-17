import {gateway} from "ai";
import {requireSparkUser,authErrorResponse} from "@/lib/spark-ai/auth";
import {FREE_CHAT_MODELS,DEFAULT_FREE_CHAT_MODEL,MODEL_DATA_HANDLING_NOTICE} from "@/lib/spark-ai/models";
export const runtime="nodejs";
export async function GET(request:Request){
 try{
  await requireSparkUser(request);
  const catalogue=await gateway.getAvailableModels();
  const models=FREE_CHAT_MODELS.map(model=>{
   const entry=catalogue.models.find(item=>item.id===model.id);
   const pricing=entry?.pricing;
   const verified=!!pricing&&Number(pricing.input)===0&&Number(pricing.output)===0&&(pricing as {varies_by_provider?:boolean}).varies_by_provider!==true;
   return {...model,priceStatus:verified?"verified-zero":"blocked",pricingVerifiedAt:new Date().toISOString(),inputPrice:pricing?.input??null,outputPrice:pricing?.output??null};
  });
  return Response.json({models,defaultModel:DEFAULT_FREE_CHAT_MODEL,pricingPolicy:"zero-listed-price-only",catalogueCheckedAt:new Date().toISOString(),providerNotice:MODEL_DATA_HANDLING_NOTICE+" These providers are currently suitable only for non-sensitive preview evaluation; production suitability requires separate provider-policy approval."},{headers:{"Cache-Control":"private,no-store"}});
 }catch(e){
  if(e instanceof Error&&e.message.includes("AI Gateway"))return Response.json({error:"Live model pricing could not be verified. All models are blocked until the catalogue is available."},{status:503,headers:{"Cache-Control":"private,no-store"}});
  return authErrorResponse(e);
 }
}
