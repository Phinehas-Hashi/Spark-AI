import {requireSparkUser,authErrorResponse} from "@/lib/spark-ai/auth";
import {callSparkAdmin} from "@/lib/supabase/admin";
export const runtime="nodejs";
export async function GET(request:Request){
 try{
  await requireSparkUser(request);
  const status=new URL(request.url).searchParams.get("status")||"";
  const result=await callSparkAdmin(request.headers.get("authorization"),{action:"list_verification_requests",status});
  return Response.json(result.data,{status:result.status,headers:{"Cache-Control":"private,no-store"}});
 }catch(error){return authErrorResponse(error)}
}
export async function POST(request:Request){
 try{
  await requireSparkUser(request);
  const raw=await request.text();if(raw.length>8000)return Response.json({error:"Verification review request is too large."},{status:413});
  let body:unknown;try{body=JSON.parse(raw)}catch{return Response.json({error:"Invalid JSON request."},{status:400})}
  if(!body||typeof body!=="object"||Array.isArray(body))return Response.json({error:"Invalid verification review request."},{status:400});
  const payload=body as Record<string,unknown>;
  const aliases:Record<string,string>={get_request:"get_verification_request",review_request:"review_verification_request",download_evidence:"create_verification_download",clear_evidence:"clear_verification_evidence"};
  const action=typeof payload.action==="string"?aliases[payload.action]:"";
  if(!action||!["get_verification_request","review_verification_request","create_verification_download","clear_verification_evidence"].includes(action))return Response.json({error:"Unsupported verification review action."},{status:400});
  const result=await callSparkAdmin(request.headers.get("authorization"),{...payload,action});
  return Response.json(result.data,{status:result.status,headers:{"Cache-Control":"private,no-store"}});
 }catch(error){return authErrorResponse(error)}
}
