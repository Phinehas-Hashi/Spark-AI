import {requireSparkUser,authErrorResponse} from "@/lib/spark-ai/auth";
import {callSparkAdmin} from "@/lib/supabase/admin";
export const runtime="nodejs";
export async function GET(request:Request){
 try{
  await requireSparkUser(request);
  const url=new URL(request.url),reportId=url.searchParams.get("reportId"),status=url.searchParams.get("status")||"";
  const result=await callSparkAdmin(request.headers.get("authorization"),reportId?{action:"get_moderation_report",reportId}:{action:"list_moderation_reports",status});
  return Response.json(result.data,{status:result.status,headers:{"Cache-Control":"private,no-store"}});
 }catch(error){return authErrorResponse(error)}
}
export async function POST(request:Request){
 try{
  await requireSparkUser(request);
  const raw=await request.text();if(raw.length>5000)return Response.json({error:"Moderation action is too large."},{status:413});
  let body:unknown;try{body=JSON.parse(raw)}catch{return Response.json({error:"Invalid JSON request."},{status:400})}
  if(!body||typeof body!=="object"||Array.isArray(body))return Response.json({error:"Invalid moderation action."},{status:400});
  const p=body as Record<string,unknown>;
  if(!["update_moderation_report","add_moderation_internal_note"].includes(String(p.action)))return Response.json({error:"Unsupported moderation action."},{status:400});
  const result=await callSparkAdmin(request.headers.get("authorization"),p);
  return Response.json(result.data,{status:result.status,headers:{"Cache-Control":"private,no-store"}});
 }catch(error){return authErrorResponse(error)}
}
