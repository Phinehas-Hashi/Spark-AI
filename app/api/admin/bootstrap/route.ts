import {requireSparkUser,authErrorResponse} from "@/lib/spark-ai/auth";
import {callSparkData} from "@/lib/supabase/server";

export const runtime="nodejs";

export async function POST(request:Request){
  let identity;
  try{identity=await requireSparkUser(request);}catch(error){return authErrorResponse(error);}
  if(!identity.emailVerified||!identity.email){
    return Response.json({error:"Verify your sign-in email before claiming workspace ownership."},{status:403,headers:{"Cache-Control":"no-store"}});
  }
  const result=await callSparkData(request.headers.get("authorization"),{action:"bootstrap_founder"});
  return Response.json(result.data,{status:result.status,headers:{"Cache-Control":"no-store"}});
}
