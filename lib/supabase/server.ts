import "server-only";
type DataResult={ok:boolean;status:number;data:Record<string,unknown>};
export async function callSparkData(authorization:string|null,body:Record<string,unknown>):Promise<DataResult>{
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 if(!url||!key)throw new Error("Spark AI data service is not configured.");
 if(!authorization||!authorization.startsWith("Bearer "))return {ok:false,status:401,data:{error:"Sign in to continue."}};
 const response=await fetch(`${url}/functions/v1/spark-ai-data`,{
  method:"POST",headers:{apikey:key,Authorization:authorization,"Content-Type":"application/json"},body:JSON.stringify(body),cache:"no-store"
 });
 let data:Record<string,unknown>={};
 try{const parsed=await response.json();if(parsed&&typeof parsed==="object")data=parsed as Record<string,unknown>}catch{}
 return {ok:response.ok,status:response.status,data};
}