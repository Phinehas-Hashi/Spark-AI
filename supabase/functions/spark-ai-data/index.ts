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
   const today=new Date().toISOString().slice(0,10),monthStart=today.slice(0,7)+"-01",start=new Date(Date.now()-29*86400000).toISOString().slice(0,10);
   const [{data,error},{data:entitlement,error:entitlementError}]=await Promise.all([
    db.from("usage_daily").select("usage_date,request_count,input_tokens,output_tokens").eq("owner_uid",uid).gte("usage_date",start).lte("usage_date",today).order("usage_date",{ascending:false}),
    db.from("account_entitlements").select("plan,ai_enabled").eq("owner_uid",uid).maybeSingle()
   ]);
   if(error)throw error;if(entitlementError)throw entitlementError;
   const rows=data??[],sum=(items:typeof rows)=>items.reduce((a,r)=>({requests:a.requests+Number(r.request_count||0),inputTokens:a.inputTokens+Number(r.input_tokens||0),outputTokens:a.outputTokens+Number(r.output_tokens||0)}),{requests:0,inputTokens:0,outputTokens:0});
   const plan=entitlement?.plan==="premium"?"premium":"free",limits=plan==="premium"?{dailyRequests:30,monthlyRequests:500,maxInputTokens:8000,maxOutputTokens:1500}:{dailyRequests:5,monthlyRequests:50,maxInputTokens:4000,maxOutputTokens:768};
   const monthUsage=sum(rows.filter(r=>r.usage_date>=monthStart));
   const todayUsage=sum(rows.filter(r=>r.usage_date===today));
   return reply({plan,aiEnabled:entitlement?.ai_enabled??true,today:todayUsage,last30Days:sum(rows),month:monthUsage,limits,remaining:{dailyRequests:Math.max(0,limits.dailyRequests-todayUsage.requests),monthlyRequests:Math.max(0,limits.monthlyRequests-monthUsage.requests)}});
  }
  if(action==="list_conversations"){const {data,error}=await db.from("conversations").select("id,title,status,created_at,updated_at,last_message_at").eq("owner_uid",uid).eq("status","active").order("last_message_at",{ascending:false}).limit(50);if(error)throw error;return reply({conversations:data??[]})}
  if(action==="create_conversation"){const title=typeof body.title==="string"?body.title.trim().slice(0,120):"New conversation";const {data,error}=await db.from("conversations").insert({owner_uid:uid,title:title||"New conversation"}).select("id,title,status,created_at,updated_at,last_message_at").single();if(error)throw error;return reply({conversation:data},201)}
  if(action==="get_conversation"){const id=typeof body.conversationId==="string"?body.conversationId:"";if(!/^[0-9a-f-]{36}$/i.test(id))return reply({error:"Invalid conversation."},400);const {data:conversation,error}=await db.from("conversations").select("id,title,status,created_at,updated_at,last_message_at").eq("id",id).eq("owner_uid",uid).eq("status","active").maybeSingle();if(error)throw error;if(!conversation)return reply({error:"Conversation not found."},404);const {data:messages,error:me}=await db.from("messages").select("id,role,content,model,created_at").eq("conversation_id",id).eq("owner_uid",uid).order("created_at",{ascending:true}).limit(100);if(me)throw me;return reply({conversation,messages:messages??[]})}
  if(action==="archive_conversation"){const id=typeof body.conversationId==="string"?body.conversationId:"";if(!/^[0-9a-f-]{36}$/i.test(id))return reply({error:"Invalid conversation."},400);const {data,error}=await db.from("conversations").update({status:"archived",updated_at:new Date().toISOString()}).eq("id",id).eq("owner_uid",uid).eq("status","active").select("id").maybeSingle();if(error)throw error;if(!data)return reply({error:"Conversation not found."},404);return reply({archived:true})}
  if(action==="prepare_chat"){
   const id=typeof body.conversationId==="string"?body.conversationId:"",message=typeof body.message==="string"?body.message.trim():"";
   if(!/^[0-9a-f-]{36}$/i.test(id)||!message||message.length>12000)return reply({error:"Provide a valid conversation and a message of up to 12,000 characters."},400);
   const {data:conversation,error:ce}=await db.from("conversations").select("id,title").eq("id",id).eq("owner_uid",uid).eq("status","active").maybeSingle();
   if(ce)throw ce;if(!conversation)return reply({error:"Conversation not found."},404);
   const {data:history,error:he}=await db.from("messages").select("role,content").eq("conversation_id",id).eq("owner_uid",uid).order("created_at",{ascending:false}).limit(20);
   if(he)throw he;
   const historyRows=(history??[]).reverse(),estimated=Math.ceil((message.length+historyRows.reduce((n,r)=>n+r.content.length,0)+260)/4);
   const {data:reservation,error:re}=await db.rpc("reserve_chat_quota",{p_owner_uid:uid,p_estimated_input_tokens:estimated});
   if(re)throw re;
   if(!reservation?.allowed){
    const status=reservation?.reason==="daily_limit"||reservation?.reason==="monthly_limit"?429:reservation?.reason==="access_suspended"?403:reservation?.reason==="input_limit"?413:400;
    return reply({error:reservation?.reason==="daily_limit"?"Daily request allowance reached.":reservation?.reason==="monthly_limit"?"Monthly request allowance reached.":reservation?.reason==="access_suspended"?"Spark AI access is suspended.":reservation?.reason==="input_limit"?"This conversation exceeds your plan's input-token allowance.":"This request could not be reserved.",reason:reservation?.reason,plan:reservation?.plan,limits:{daily:reservation?.dailyLimit,monthly:reservation?.monthlyLimit,input:reservation?.maxInputTokens}},status);
   }
   const {error:se}=await db.from("messages").insert({conversation_id:id,owner_uid:uid,role:"user",content:message});
   if(se){await db.rpc("release_chat_reservation",{p_owner_uid:uid,p_reservation_id:reservation.reservationId});throw se;}
   return reply({conversation,history:historyRows,reservationId:reservation.reservationId,plan:reservation.plan,maxOutputTokens:reservation.maxOutputTokens,remaining:{dailyRequests:Math.max(0,reservation.dailyLimit-reservation.dailyUsed),monthlyRequests:Math.max(0,reservation.monthlyLimit-reservation.monthlyUsed)}});
  }
  if(action==="complete_chat"){
   const reservationId=typeof body.reservationId==="string"?body.reservationId:"";
   const inputTokens=Number.isFinite(Number(body.inputTokens))?Math.max(0,Math.min(10000000,Math.trunc(Number(body.inputTokens)))):0;
   const outputTokens=Number.isFinite(Number(body.outputTokens))?Math.max(0,Math.min(10000000,Math.trunc(Number(body.outputTokens)))):0;
   if(!/^[0-9a-f-]{36}$/i.test(reservationId))return reply({error:"Invalid quota reservation."},400);
   const {data,error}=await db.rpc("complete_chat_reservation",{p_owner_uid:uid,p_reservation_id:reservationId,p_input_tokens:inputTokens,p_output_tokens:outputTokens});
   if(error)throw error;if(!data)return reply({error:"Quota reservation was not active."},409);return reply({completed:true});
  }
  if(action==="release_chat"){
   const reservationId=typeof body.reservationId==="string"?body.reservationId:"";
   if(!/^[0-9a-f-]{36}$/i.test(reservationId))return reply({error:"Invalid quota reservation."},400);
   const {data,error}=await db.rpc("release_chat_reservation",{p_owner_uid:uid,p_reservation_id:reservationId});
   if(error)throw error;return reply({released:Boolean(data)});
  }
  if(action==="save_assistant"){const id=typeof body.conversationId==="string"?body.conversationId:"",content=typeof body.content==="string"?body.content.trim().slice(0,24000):"",model=typeof body.model==="string"?body.model.slice(0,160):null;if(!/^[0-9a-f-]{36}$/i.test(id)||!content)return reply({error:"Invalid assistant message."},400);const {data:conversation,error:ce}=await db.from("conversations").select("id,title").eq("id",id).eq("owner_uid",uid).eq("status","active").maybeSingle();if(ce)throw ce;if(!conversation)return reply({error:"Conversation not found."},404);const {error:se}=await db.from("messages").insert({conversation_id:id,owner_uid:uid,role:"assistant",content,model});if(se)throw se;const now=new Date().toISOString(),title=conversation.title==="New conversation"&&typeof body.firstUserMessage==="string"?(body.firstUserMessage.trim().slice(0,80)||conversation.title):conversation.title;const {error:ue}=await db.from("conversations").update({title,updated_at:now,last_message_at:now}).eq("id",id).eq("owner_uid",uid);if(ue)throw ue;const inputTokens=Number.isFinite(Number(body.inputTokens))?Math.max(0,Math.min(10000000,Math.trunc(Number(body.inputTokens)))):0;const outputTokens=Number.isFinite(Number(body.outputTokens))?Math.max(0,Math.min(10000000,Math.trunc(Number(body.outputTokens)))):0;return reply({saved:true})}

  if(action==="list_workflows"){
   const {data,error}=await db.from("workflow_definitions").select("id,name,description,version,status,definition,created_at,updated_at").eq("owner_uid",uid).neq("status","archived").order("updated_at",{ascending:false}).limit(100);
   if(error)throw error;return reply({workflows:data??[]});
  }
  if(action==="save_workflow"){
   const id=typeof body.id==="string"?body.id:"",name=typeof body.name==="string"?body.name.trim().slice(0,120):"",description=typeof body.description==="string"?body.description.trim().slice(0,2000):"",definition=body.definition;
   if(!name||!definition||typeof definition!=="object"||Array.isArray(definition)||JSON.stringify(definition).length>100000)return reply({error:"Provide a workflow name and a valid workflow definition."},400);
   const record={name,description,definition,status:"draft",updated_at:new Date().toISOString()};
   if(id){
    if(!/^[0-9a-f-]{36}$/i.test(id))return reply({error:"Invalid workflow ID."},400);
    const {data:existing,error:lookupError}=await db.from("workflow_definitions").select("id,version").eq("id",id).eq("owner_uid",uid).maybeSingle();
    if(lookupError)throw lookupError;if(!existing)return reply({error:"Workflow not found."},404);
    const {data,error}=await db.from("workflow_definitions").update({...record,version:Number(existing.version)+1}).eq("id",id).eq("owner_uid",uid).select("id,name,description,version,status,definition,created_at,updated_at").single();
    if(error)throw error;return reply({workflow:data});
   }
   const {data,error}=await db.from("workflow_definitions").insert({...record,owner_uid:uid}).select("id,name,description,version,status,definition,created_at,updated_at").single();
   if(error)throw error;return reply({workflow:data},201);
  }
  if(action==="list_agents"){
   const {data,error}=await db.from("agent_profiles").select("id,name,description,instructions,workflow_id,status,settings,created_at,updated_at").eq("owner_uid",uid).neq("status","archived").order("updated_at",{ascending:false}).limit(100);
   if(error)throw error;return reply({agents:data??[]});
  }
  if(action==="save_agent"){
   const id=typeof body.id==="string"?body.id:"",name=typeof body.name==="string"?body.name.trim().slice(0,120):"",description=typeof body.description==="string"?body.description.trim().slice(0,2000):"",instructions=typeof body.instructions==="string"?body.instructions.trim().slice(0,12000):"",workflowId=typeof body.workflowId==="string"?body.workflowId:null;
   if(!name)return reply({error:"An agent name is required."},400);
   if(workflowId){const {data:workflow,error}=await db.from("workflow_definitions").select("id").eq("id",workflowId).eq("owner_uid",uid).maybeSingle();if(error)throw error;if(!workflow)return reply({error:"The selected workflow was not found."},404);}
   const record={name,description,instructions,workflow_id:workflowId,status:"draft",updated_at:new Date().toISOString()};
   if(id){
    if(!/^[0-9a-f-]{36}$/i.test(id))return reply({error:"Invalid agent ID."},400);
    const {data:existing,error:lookupError}=await db.from("agent_profiles").select("id").eq("id",id).eq("owner_uid",uid).maybeSingle();
    if(lookupError)throw lookupError;if(!existing)return reply({error:"Agent not found."},404);
    const {data,error}=await db.from("agent_profiles").update(record).eq("id",id).eq("owner_uid",uid).select("id,name,description,instructions,workflow_id,status,settings,created_at,updated_at").single();
    if(error)throw error;return reply({agent:data});
   }
   const {data,error}=await db.from("agent_profiles").insert({...record,owner_uid:uid}).select("id,name,description,instructions,workflow_id,status,settings,created_at,updated_at").single();
   if(error)throw error;return reply({agent:data},201);
  }
  return reply({error:"Unknown data operation."},400);
 }catch(error){console.error("Spark AI data operation failed",error instanceof Error?error.message:"unknown");return reply({error:"Spark AI data operation failed."},500)}
});