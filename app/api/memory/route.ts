import {requireSparkUser,authErrorResponse} from "@/lib/spark-ai/auth";
import {callSparkData} from "@/lib/supabase/server";
export const runtime="nodejs";
export async function GET(request:Request){
 try{await requireSparkUser(request);const result=await callSparkData(request.headers.get("authorization"),{action:"get_user_memory"});return Response.json(result.data,{status:result.status,headers:{"Cache-Control":"private,no-store"}})}
 catch(error){return authErrorResponse(error)}
}
export async function POST(request:Request){
 try{
  await requireSparkUser(request);
  const raw=await request.text();if(raw.length>12000)return Response.json({error:"Memory request is too large."},{status:413});
  let body:Record<string,unknown>;try{body=JSON.parse(raw)}catch{return Response.json({error:"Invalid JSON."},{status:400})}
  const action=body.action;
  if(!["set_user_memory_enabled","save_user_memory","clear_user_memory"].includes(String(action)))return Response.json({error:"Unsupported memory action."},{status:400});
  const result=await callSparkData(request.headers.get("authorization"),{...body,action});
  return Response.json(result.data,{status:result.status,headers:{"Cache-Control":"private,no-store"}});
 }catch(error){return authErrorResponse(error)}
}
export async function DELETE(request:Request){
 try{
  await requireSparkUser(request);
  const memoryId=new URL(request.url).searchParams.get("id")||"";
  const result=await callSparkData(request.headers.get("authorization"),{action:"delete_user_memory",memoryId});
  return Response.json(result.data,{status:result.status});
 }catch(error){return authErrorResponse(error)}
}
