import {requireSparkUser,authErrorResponse} from "@/lib/spark-ai/auth";
import {callSparkAdmin} from "@/lib/supabase/admin";
export const runtime="nodejs";
export async function GET(request:Request){
 try{await requireSparkUser(request);const view=new URL(request.url).searchParams.get("view");const r=await callSparkAdmin(request.headers.get("authorization"),{action:view==="workspace"?"get_workspace":"list_my_invitations"});return Response.json(r.data,{status:r.status,headers:{"Cache-Control":"no-store"}})}catch(e){return authErrorResponse(e)}
}
export async function POST(request:Request){
 try{
  await requireSparkUser(request);
  let body:unknown;try{body=await request.json()}catch{return Response.json({error:"Invalid JSON request."},{status:400})}
  if(!body||typeof body!=="object"||Array.isArray(body))return Response.json({error:"Invalid request."},{status:400});
  const payload=body as Record<string,unknown>;
  const r=await callSparkAdmin(request.headers.get("authorization"),payload);
  const member=r.data.member as {role?:string}|undefined;
  if(r.status===200&&payload.action==="get_workspace"&&member?.role==="founder"){
   return Response.json({...r.data,platformStatus:{chatActivationEnabled:process.env.SPARK_AI_CHAT_ENABLED==="true",gatewayCredentialConfigured:Boolean(process.env.AI_GATEWAY_API_KEY),paidModelsAllowed:false,paidFallbacksAllowed:false,externalExecutionEnabled:false,deploymentTarget:process.env.VERCEL_ENV??"unknown"}},{status:r.status,headers:{"Cache-Control":"no-store"}});
  }
  return Response.json(r.data,{status:r.status,headers:{"Cache-Control":"no-store"}});
 }catch(e){return authErrorResponse(e)}
}