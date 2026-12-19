import {requireSparkUser,authErrorResponse} from "@/lib/spark-ai/auth";
import {callSparkAdmin} from "@/lib/supabase/admin";
export const runtime="nodejs";
export async function GET(request:Request){
 try{
  await requireSparkUser(request);
  const status=new URL(request.url).searchParams.get("status")||"";
  const result=await callSparkAdmin(request.headers.get("authorization"),{action:"list_shared_knowledge_resources",status});
  return Response.json(result.data,{status:result.status,headers:{"Cache-Control":"private,no-store"}});
 }catch(error){return authErrorResponse(error)}
}
export async function POST(request:Request){
 try{
  await requireSparkUser(request);
  const raw=await request.text();if(raw.length>110000)return Response.json({error:"Shared resource request is too large."},{status:413});
  let body:unknown;try{body=JSON.parse(raw)}catch{return Response.json({error:"Invalid JSON request."},{status:400})}
  if(!body||typeof body!=="object"||Array.isArray(body))return Response.json({error:"Invalid shared resource request."},{status:400});
  const payload=body as Record<string,unknown>;
  if(!["get_shared_knowledge_resource","save_shared_knowledge_resource","set_shared_knowledge_resource_status"].includes(String(payload.action)))return Response.json({error:"Unsupported shared resource action."},{status:400});
  const result=await callSparkAdmin(request.headers.get("authorization"),payload);
  return Response.json(result.data,{status:result.status,headers:{"Cache-Control":"private,no-store"}});
 }catch(error){return authErrorResponse(error)}
}