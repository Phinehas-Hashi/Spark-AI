import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {createClient} from "npm:@supabase/supabase-js@2.57.4";
import {createRemoteJWKSet,jwtVerify} from "npm:jose@6.1.0";
const FIREBASE_PROJECT_ID="spark-stack-academy-ssa";
const issuer=`https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
const jwks=createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
function reply(data:unknown,status=200){return new Response(JSON.stringify(data),{status,headers:cors})}
async function getUid(request:Request):Promise<string|null>{
 const match=/^Bearer ([A-Za-z0-9._~-]+)$/.exec(request.headers.get("authorization")??"");if(!match)return null;
 try{const {payload}=await jwtVerify(match[1],jwks,{issuer,audience:FIREBASE_PROJECT_ID,algorithms:["RS256"],clockTolerance:5});return typeof payload.sub==="string"&&payload.sub.length>0&&payload.sub.length<=128?payload.sub:null}catch{return null}
}
Deno.serve(async(request:Request)=>{
 if(request.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(request.method!=="POST")return reply({error:"Method not allowed."},405);
 const uid=await getUid(request);if(!uid)return reply({error:"Your session has expired. Sign in again."},401);
 let body:Record<string,unknown>;try{const raw=await request.text();if(raw.length>20000)return reply({error:"Request is too large."},413);body=JSON.parse(raw);if(!body||typeof body!=="object"||Array.isArray(body))return reply({error:"Invalid request."},400)}catch{return reply({error:"Invalid JSON request."},400)}
 const url=Deno.env.get("SUPABASE_URL");
 let secret:string|null=null;
 try{const keys=JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")??"{}");secret=typeof keys.default==="string"?keys.default:null}catch{}
 secret=secret??Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??null;
 if(!url||!secret)return reply({error:"Spark AI data service is not configured."},503);
 const clientOptions:Record<string,unknown>={db:{schema:"spark_ai"},auth:{autoRefreshToken:false,persistSession:false}};
 // New sb_secret keys are sent only in the apikey header, never as a Bearer JWT.
 if(secret.startsWith("sb_secret_"))clientOptions.global={headers:{Authorization:""}};
 const db=createClient(url,secret,clientOptions as Parameters<typeof createClient>[2]);
 const action=typeof body.action==="string"?body.action:"";
 try{
  if(action==="get_usage"){
   const today=new Date().toISOString().slice(0,10),start=new Date(Date.now()-29*86400000).toISOString().slice(0,10);
   const {data,error}=await db.from("usage_daily").select("usage_date,request_count,input_tokens,output_tokens").eq("owner_uid",uid).gte("usage_date",start).lte("usage_date",today).order("usage_date",{ascending:false});
   if(error)throw error;
   const rows=data??[],sum=(items:typeof rows)=>items.reduce((a,r)=>({requests:a.requests+Number(r.request_count||0),inputTokens:a.inputTokens+Number(r.input_tokens||0),outputTokens:a.outputTokens+Number(r.output_tokens||0)}),{requests:0,inputTokens:0,outputTokens:0});
   return reply({today:sum(rows.filter(r=>r.usage_date===today)),last30Days:sum(rows)});
  }
  if(action==="list_conversations"){const {data,error}=await db.from("conversations").select("id,title,status,created_at,updated_at,last_message_at").eq("owner_uid",uid).eq("status","active").order("last_message_at",{ascending:false}).limit(50);if(error)throw error;return reply({conversations:data??[]})}
  if(action==="create_conversation"){const title=typeof body.title==="string"?body.title.trim().slice(0,120):"New conversation";const {data,error}=await db.from("conversations").insert({owner_uid:uid,title:title||"New conversation"}).select("id,title,status,created_at,updated_at,last_message_at").single();if(error)throw error;return reply({conversation:data},201)}
  if(action==="get_conversation"){const id=typeof body.conversationId==="string"?body.conversationId:"";if(!/^[0-9a-f-]{36}$/i.test(id))return reply({error:"Invalid conversation."},400);const {data:conversation,error}=await db.from("conversations").select("id,title,status,created_at,updated_at,last_message_at").eq("id",id).eq("owner_uid",uid).eq("status","active").maybeSingle();if(error)throw error;if(!conversation)return reply({error:"Conversation not found."},404);const {data:messages,error:me}=await db.from("messages").select("id,role,content,model,created_at").eq("conversation_id",id).eq("owner_uid",uid).order("created_at",{ascending:true}).limit(100);if(me)throw me;return reply({conversation,messages:messages??[]})}
  if(action==="archive_conversation"){const id=typeof body.conversationId==="string"?body.conversationId:"";if(!/^[0-9a-f-]{36}$/i.test(id))return reply({error:"Invalid conversation."},400);const {data,error}=await db.from("conversations").update({status:"archived",updated_at:new Date().toISOString()}).eq("id",id).eq("owner_uid",uid).eq("status","active").select("id").maybeSingle();if(error)throw error;if(!data)return reply({error:"Conversation not found."},404);return reply({archived:true})}
  if(action==="prepare_chat"){const id=typeof body.conversationId==="string"?body.conversationId:"",message=typeof body.message==="string"?body.message.trim():"";if(!/^[0-9a-f-]{36}$/i.test(id)||!message||message.length>4000)return reply({error:"Provide a valid conversation and a message of up to 4,000 characters."},400);const {data:conversation,error:ce}=await db.from("conversations").select("id,title").eq("id",id).eq("owner_uid",uid).eq("status","active").maybeSingle();if(ce)throw ce;if(!conversation)return reply({error:"Conversation not found."},404);const {data:history,error:he}=await db.from("messages").select("role,content").eq("conversation_id",id).eq("owner_uid",uid).order("created_at",{ascending:false}).limit(20);if(he)throw he;const {error:se}=await db.from("messages").insert({conversation_id:id,owner_uid:uid,role:"user",content:message});if(se)throw se;const {error:usageError}=await db.rpc("increment_usage",{p_owner_uid:uid,p_usage_date:new Date().toISOString().slice(0,10),p_request_count:1,p_input_tokens:0,p_output_tokens:0});if(usageError)throw usageError;return reply({conversation,history:(history??[]).reverse()})}
  if(action==="save_assistant"){const id=typeof body.conversationId==="string"?body.conversationId:"",content=typeof body.content==="string"?body.content.trim().slice(0,24000):"",model=typeof body.model==="string"?body.model.slice(0,160):null;if(!/^[0-9a-f-]{36}$/i.test(id)||!content)return reply({error:"Invalid assistant message."},400);const {data:conversation,error:ce}=await db.from("conversations").select("id,title").eq("id",id).eq("owner_uid",uid).eq("status","active").maybeSingle();if(ce)throw ce;if(!conversation)return reply({error:"Conversation not found."},404);const {error:se}=await db.from("messages").insert({conversation_id:id,owner_uid:uid,role:"assistant",content,model});if(se)throw se;const now=new Date().toISOString(),title=conversation.title==="New conversation"&&typeof body.firstUserMessage==="string"?(body.firstUserMessage.trim().slice(0,80)||conversation.title):conversation.title;const {error:ue}=await db.from("conversations").update({title,updated_at:now,last_message_at:now}).eq("id",id).eq("owner_uid",uid);if(ue)throw ue;const inputTokens=Number.isFinite(Number(body.inputTokens))?Math.max(0,Math.min(10000000,Math.trunc(Number(body.inputTokens)))):0;const outputTokens=Number.isFinite(Number(body.outputTokens))?Math.max(0,Math.min(10000000,Math.trunc(Number(body.outputTokens)))):0;const {error:usageError}=await db.rpc("increment_usage",{p_owner_uid:uid,p_usage_date:new Date().toISOString().slice(0,10),p_request_count:0,p_input_tokens:inputTokens,p_output_tokens:outputTokens});if(usageError)throw usageError;return reply({saved:true})}
  return reply({error:"Unknown data operation."},400);
 }catch(error){console.error("Spark AI data operation failed",error instanceof Error?error.message:"unknown");return reply({error:"Spark AI data operation failed."},500)}
});