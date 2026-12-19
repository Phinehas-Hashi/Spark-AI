import {requireSparkUser,authErrorResponse} from "@/lib/spark-ai/auth";
import {callSparkData} from "@/lib/supabase/server";
import {checkGroqModelAvailability} from "@/lib/spark-ai/groq";
export const runtime="nodejs";
export async function GET(request:Request){
 try{
  await requireSparkUser(request);
  const result=await callSparkData(request.headers.get("authorization"),{action:"get_chat_status"});
  if(!result.ok)return Response.json(result.data,{status:result.status,headers:{"Cache-Control":"private,no-store"}});
  const environmentEnabled=process.env.SPARK_AI_CHAT_ENABLED==="true";
  const groqStatus=await checkGroqModelAvailability();
  const chatEnabled=environmentEnabled&&result.data.chatEnabled===true&&groqStatus.available;
  const message=chatEnabled
   ?"Spark AI chat is available through the confirmed Groq Free plan."
   :!groqStatus.available
    ?groqStatus.reason||"Groq provider availability has not been confirmed."
    :"Chat is paused while Preview readiness and workspace safeguards are being completed.";
  return Response.json({chatEnabled,message},{headers:{"Cache-Control":"private,no-store"}});
 }catch(error){return authErrorResponse(error)}
}
