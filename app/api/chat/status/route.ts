import {requireSparkUser,authErrorResponse} from "@/lib/spark-ai/auth";
import {callSparkData} from "@/lib/supabase/server";
export const runtime="nodejs";
export async function GET(request:Request){
 try{
  await requireSparkUser(request);
  const result=await callSparkData(request.headers.get("authorization"),{action:"get_chat_status"});
  if(!result.ok)return Response.json(result.data,{status:result.status,headers:{"Cache-Control":"private,no-store"}});
  const environmentEnabled=process.env.SPARK_AI_CHAT_ENABLED==="true";
  const chatEnabled=environmentEnabled&&result.data.chatEnabled===true;
  return Response.json({chatEnabled,message:chatEnabled?"Spark AI chat is available.":"Chat is paused while preview readiness and provider safeguards are being completed."},{headers:{"Cache-Control":"private,no-store"}});
 }catch(error){return authErrorResponse(error)}
}
