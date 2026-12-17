import {requireSparkUser,authErrorResponse} from "@/lib/spark-ai/auth";
import {callSparkData} from "@/lib/supabase/server";
export const runtime="nodejs";
export async function GET(request:Request,context:{params:Promise<{conversationId:string}>}){try{await requireSparkUser(request);const {conversationId}=await context.params;const includeArchived=new URL(request.url).searchParams.get("includeArchived")==="true";const result=await callSparkData(request.headers.get("authorization"),{action:"get_conversation",conversationId,includeArchived});return Response.json(result.data,{status:result.status,headers:{"Cache-Control":"private,no-store"}})}catch(e){return authErrorResponse(e)}}
export async function DELETE(request:Request,context:{params:Promise<{conversationId:string}>}){try{await requireSparkUser(request);const {conversationId}=await context.params;const permanent=new URL(request.url).searchParams.get("permanent")==="true";const result=await callSparkData(request.headers.get("authorization"),{action:permanent?"delete_conversation":"archive_conversation",conversationId});return Response.json(result.data,{status:result.status})}catch(e){return authErrorResponse(e)}}
export async function PATCH(request:Request,context:{params:Promise<{conversationId:string}>}){
 try{
  await requireSparkUser(request);
  const {conversationId}=await context.params;
  const raw=await request.text();if(raw.length>2000)return Response.json({error:"Conversation update is too large."},{status:413});
  let body:Record<string,unknown>;try{body=JSON.parse(raw)}catch{return Response.json({error:"Invalid JSON."},{status:400})}
  const action=body.action==="restore"?"restore_conversation":"rename_conversation";
  const result=await callSparkData(request.headers.get("authorization"),{action,conversationId,title:body.title});
  return Response.json(result.data,{status:result.status});
 }catch(error){return authErrorResponse(error)}
}