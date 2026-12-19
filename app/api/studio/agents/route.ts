import {requireSparkUser,authErrorResponse} from "@/lib/spark-ai/auth";
import {callSparkData} from "@/lib/supabase/server";

export const runtime="nodejs";
export async function GET(request:Request){
  try{await requireSparkUser(request);}catch(error){return authErrorResponse(error);}
  const result=await callSparkData(request.headers.get("authorization"),{action:"list_agents"});
  return Response.json(result.data,{status:result.status,headers:{"Cache-Control":"no-store"}});
}
export async function POST(request:Request){
  try{await requireSparkUser(request);}catch(error){return authErrorResponse(error);}
  let body:Record<string,unknown>;
  try{body=await request.json();}catch{return Response.json({error:"Invalid JSON request."},{status:400});}
  const result=await callSparkData(request.headers.get("authorization"),{action:"save_agent",id:body.id,name:body.name,description:body.description,instructions:body.instructions,workflowId:body.workflowId});
  return Response.json(result.data,{status:result.status,headers:{"Cache-Control":"no-store"}});
}
