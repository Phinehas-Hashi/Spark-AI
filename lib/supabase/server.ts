import "server-only";
import { createClient } from "@supabase/supabase-js";
export function createSparkDatabase(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SECRET_KEY;
 if(!url||!key) throw new Error("Spark AI database access is not configured.");
 return createClient(url,key,{db:{schema:"spark_ai"},auth:{autoRefreshToken:false,persistSession:false}});
}