import {requireSparkUser,authErrorResponse} from "@/lib/spark-ai/auth";
import {callSparkData} from "@/lib/supabase/server";
export const runtime="nodejs";
export async function GET(request:Request){
 try{
  await requireSparkUser(request);
  const ticketId=new URL(request.url).searchParams.get("ticketId");
  const result=await callSparkData(request.headers.get("authorization"),ticketId?{action:"get_support_ticket",ticketId}:{action:"list_support_tickets"});
  return Response.json(result.data,{status:result.status,headers:{"Cache-Control":"no-store"}});
 }catch(error){return authErrorResponse(error)}
}
export async function POST(request:Request){
 try{
  await requireSparkUser(request);
  let body:unknown;try{body=await request.json()}catch{return Response.json({error:"Invalid JSON request."},{status:400})}
  if(!body||typeof body!=="object"||Array.isArray(body))return Response.json({error:"Invalid support request."},{status:400});
  const payload=body as Record<string,unknown>;
  const action=payload.action==="reply"?"reply_support_ticket":"create_support_ticket";
  const result=await callSparkData(request.headers.get("authorization"),{action,subject:payload.subject,category:payload.category,message:payload.message,ticketId:payload.ticketId});
  return Response.json(result.data,{status:result.status,headers:{"Cache-Control":"no-store"}});
 }catch(error){return authErrorResponse(error)}
}
