import {requireSparkUser,authErrorResponse} from "@/lib/spark-ai/auth";
import {callSparkData} from "@/lib/supabase/server";
export const runtime="nodejs";
const allowedActions=new Set(["create_verification_request","get_verification_request","create_verification_upload","confirm_verification_upload","withdraw_verification_request","resubmit_verification_request"]);
export async function GET(request:Request){
 try{
  await requireSparkUser(request);
  const result=await callSparkData(request.headers.get("authorization"),{action:"list_verification_requests"});
  return Response.json(result.data,{status:result.status,headers:{"Cache-Control":"private,no-store"}});
 }catch(error){return authErrorResponse(error)}
}
export async function POST(request:Request){
 try{
  await requireSparkUser(request);
  const raw=await request.text();if(raw.length>8000)return Response.json({error:"Verification request is too large."},{status:413});
  let body:unknown;try{body=JSON.parse(raw)}catch{return Response.json({error:"Invalid JSON request."},{status:400})}
  if(!body||typeof body!=="object"||Array.isArray(body))return Response.json({error:"Invalid verification request."},{status:400});
  const payload=body as Record<string,unknown>;
  const aliases:Record<string,string>={create_request:"create_verification_request",get_request:"get_verification_request",create_upload:"create_verification_upload",confirm_upload:"confirm_verification_upload",withdraw_request:"withdraw_verification_request",resubmit_request:"resubmit_verification_request"};
  const action=typeof payload.action==="string"?aliases[payload.action]:"";
  if(!action||!allowedActions.has(action))return Response.json({error:"Unsupported verification action."},{status:400});
  const result=await callSparkData(request.headers.get("authorization"),{...payload,action});
  return Response.json(result.data,{status:result.status,headers:{"Cache-Control":"private,no-store"}});
 }catch(error){return authErrorResponse(error)}
}
