import {requireSparkUser,authErrorResponse} from "@/lib/spark-ai/auth";

export const runtime="nodejs";
export async function POST(request:Request){
  try{await requireSparkUser(request);}catch(error){return authErrorResponse(error);}
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const authorization=request.headers.get("authorization");
  if(!url||!key||!authorization)return Response.json({error:"Security test service is not configured."},{status:503});
  const response=await fetch(`${url}/functions/v1/spark-ai-security`,{
    method:"POST",
    headers:{apikey:key,Authorization:authorization,"Content-Type":"application/json"},
    body:JSON.stringify({action:"run_security_checks"}),
    cache:"no-store"
  });
  let data:Record<string,unknown>={};
  try{const parsed=await response.json();if(parsed&&typeof parsed==="object")data=parsed as Record<string,unknown>;}catch{}
  return Response.json(data,{status:response.status,headers:{"Cache-Control":"no-store"}});
}
