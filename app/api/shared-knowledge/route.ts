import {requireSparkUser,authErrorResponse} from "@/lib/spark-ai/auth";
import {callSparkData} from "@/lib/supabase/server";
export const runtime="nodejs";
export async function GET(request:Request){
 try{
  await requireSparkUser(request);
  const resourceId=new URL(request.url).searchParams.get("resourceId");
  const result=await callSparkData(request.headers.get("authorization"),resourceId?{action:"get_shared_knowledge",resourceId}:{action:"list_shared_knowledge"});
  return Response.json(result.data,{status:result.status,headers:{"Cache-Control":"private,no-store"}});
 }catch(error){return authErrorResponse(error)}
}