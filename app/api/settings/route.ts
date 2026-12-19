import {requireSparkUser,authErrorResponse} from "@/lib/spark-ai/auth";
import {callSparkData} from "@/lib/supabase/server";
export const runtime="nodejs";
export async function GET(request:Request){
 try{await requireSparkUser(request);const result=await callSparkData(request.headers.get("authorization"),{action:"get_settings"});return Response.json(result.data,{status:result.status,headers:{"Cache-Control":"no-store"}})}catch(e){return authErrorResponse(e)}
}
export async function PUT(request:Request){
 try{await requireSparkUser(request);let body:unknown;try{body=await request.json()}catch{return Response.json({error:"Invalid JSON request."},{status:400})}if(!body||typeof body!=="object"||Array.isArray(body))return Response.json({error:"Invalid settings payload."},{status:400});const p=body as Record<string,unknown>;const action=typeof p.workspaceName==="string"||typeof p.defaultModel==="string"||p.notifications?"save_settings":"save_preferences";const result=await callSparkData(request.headers.get("authorization"),{action,workspaceName:p.workspaceName,defaultModel:p.defaultModel,notifications:p.notifications,profileDisplayName:p.profileDisplayName,personalization:p.personalization});return Response.json(result.data,{status:result.status,headers:{"Cache-Control":"no-store"}})}catch(e){return authErrorResponse(e)}
}
