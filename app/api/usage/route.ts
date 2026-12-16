import {requireSparkUser,authErrorResponse} from "@/lib/spark-ai/auth";
import {callSparkData} from "@/lib/supabase/server";
export const runtime="nodejs";
export async function GET(request:Request){
 try{
  await requireSparkUser(request);
  const result=await callSparkData(request.headers.get("authorization"),{action:"get_usage"});
  return Response.json(result.data,{status:result.status,headers:{"Cache-Control":"no-store"}});
 }catch(e){return authErrorResponse(e)}
}
