import {requireSparkUser,authErrorResponse} from "@/lib/spark-ai/auth";
import {callSparkData} from "@/lib/supabase/server";
export const runtime="nodejs";
export async function GET(request:Request){
 try{
  await requireSparkUser(request);
  const reportId=new URL(request.url).searchParams.get("reportId");
  const result=await callSparkData(request.headers.get("authorization"),reportId?{action:"get_my_moderation_report",reportId}:{action:"list_my_moderation_reports"});
  return Response.json(result.data,{status:result.status,headers:{"Cache-Control":"private,no-store"}});
 }catch(error){return authErrorResponse(error)}
}
export async function POST(request:Request){
 try{
  await requireSparkUser(request);
  const raw=await request.text();if(raw.length>12000)return Response.json({error:"Report is too large."},{status:413});
  let body:unknown;try{body=JSON.parse(raw)}catch{return Response.json({error:"Invalid JSON request."},{status:400})}
  if(!body||typeof body!=="object"||Array.isArray(body))return Response.json({error:"Invalid report."},{status:400});
  const p=body as Record<string,unknown>;
  const result=await callSparkData(request.headers.get("authorization"),{action:"create_moderation_report",category:p.category,sourceType:p.sourceType,sourceLabel:p.sourceLabel,excerpt:p.excerpt,description:p.description});
  return Response.json(result.data,{status:result.status,headers:{"Cache-Control":"private,no-store"}});
 }catch(error){return authErrorResponse(error)}
}
