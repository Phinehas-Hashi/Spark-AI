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

  if(action==="list_tools"){
   const {data,error}=await db.from("tool_definitions").select("id,slug,name,description,input_schema,permission_scopes,enabled,requires_approval,execution_kind,created_at,updated_at").eq("owner_uid",uid).order("created_at",{ascending:false}).limit(100);
   if(error)throw error;return reply({tools:data??[],allowedScopes:["workspace.read","workspace.write","knowledge.read","knowledge.write","workflow.read","workflow.write"]});
  }
  if(action==="register_tool"){
   const slug=typeof body.slug==="string"?body.slug.trim().toLowerCase():"",name=typeof body.name==="string"?body.name.trim().slice(0,100):"",description=typeof body.description==="string"?body.description.trim().slice(0,1000):"",inputSchema=body.inputSchema,scopes=body.permissionScopes;
   const allowedScopes=new Set(["workspace.read","workspace.write","knowledge.read","knowledge.write","workflow.read","workflow.write"]);
   if(!/^[a-z][a-z0-9_-]{1,63}$/.test(slug)||!name)return reply({error:"Provide a valid tool slug and name."},400);
   if(!Array.isArray(scopes)||scopes.length>6||scopes.some((s)=>typeof s!=="string"||!allowedScopes.has(s))||new Set(scopes).size!==scopes.length)return reply({error:"One or more permission scopes are not allowlisted."},400);
   if(!inputSchema||typeof inputSchema!=="object"||Array.isArray(inputSchema)||inputSchema.type!=="object"||inputSchema.additionalProperties!==false||!inputSchema.properties||typeof inputSchema.properties!=="object"||Array.isArray(inputSchema.properties)||Object.keys(inputSchema.properties).length>20)return reply({error:"Use a restricted object input schema with additionalProperties=false and at most 20 fields."},400);
   const allowedTypes=new Set(["string","number","integer","boolean"]),allowedFieldKeys=new Set(["type","description","enum","minimum","maximum","minLength","maxLength"]);
   for(const [key,field] of Object.entries(inputSchema.properties as Record<string,unknown>)){
    if(!/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/.test(key)||!field||typeof field!=="object"||Array.isArray(field))return reply({error:"The input schema contains an invalid field."},400);
    const spec=field as Record<string,unknown>;if(typeof spec.type!=="string"||!allowedTypes.has(spec.type)||Object.keys(spec).some(k=>!allowedFieldKeys.has(k)))return reply({error:"Only simple string, number, integer and boolean fields are supported."},400);
    if(spec.description!==undefined&&(typeof spec.description!=="string"||spec.description.length>240))return reply({error:"A field description is too long."},400);
    if(spec.enum!==undefined&&(!Array.isArray(spec.enum)||spec.enum.length>20||spec.enum.some(v=>!["string","number","boolean"].includes(typeof v))))return reply({error:"A field enum is invalid."},400);
   }
   if(inputSchema.required!==undefined&&(!Array.isArray(inputSchema.required)||inputSchema.required.some((k)=>typeof k!=="string"||!(k in inputSchema.properties))))return reply({error:"Required fields must match declared input properties."},400);
   if(JSON.stringify(inputSchema).length>12000)return reply({error:"The input schema is too large."},413);
   const cleanSchema={type:"object",properties:inputSchema.properties,required:Array.isArray(inputSchema.required)?inputSchema.required:[],additionalProperties:false};
   const {data,error}=await db.from("tool_definitions").insert({owner_uid:uid,slug,name,description,input_schema:cleanSchema,permission_scopes:scopes,enabled:false,requires_approval:true,execution_kind:"manual"}).select("id,slug,name,description,input_schema,permission_scopes,enabled,requires_approval,execution_kind,created_at,updated_at").single();
   if(error){if(error.code==="23505")return reply({error:"A tool with this slug already exists."},409);throw error;}return reply({tool:data,executionEnabled:false},201);
  }
  if(action==="request_tool_review"){
   const toolId=typeof body.toolId==="string"?body.toolId:"",requestedScopes=body.requestedScopes,summary=body.inputSummary;
   if(!/^[0-9a-f-]{36}$/i.test(toolId)||!Array.isArray(requestedScopes)||requestedScopes.length===0||requestedScopes.length>6||!summary||typeof summary!=="object"||Array.isArray(summary)||JSON.stringify(summary).length>8000)return reply({error:"Provide a tool, requested scopes and a short input summary."},400);
   const {data:tool,error:te}=await db.from("tool_definitions").select("id,slug,permission_scopes,requires_approval,enabled").eq("id",toolId).eq("owner_uid",uid).maybeSingle();
   if(te)throw te;if(!tool)return reply({error:"Tool not found."},404);
   if(requestedScopes.some((s)=>typeof s!=="string"||!tool.permission_scopes.includes(s))||new Set(requestedScopes).size!==requestedScopes.length)return reply({error:"Requested scopes must be a subset of the tool's registered scopes."},403);
   const {data:run,error:re}=await db.from("agent_runs").insert({owner_uid:uid,status:"waiting_approval",input:{review_only:true,tool_slug:tool.slug}}).select("id").single();
   if(re)throw re;
   const {data:approval,error:ae}=await db.from("approval_requests").insert({owner_uid:uid,run_id:run.id,tool_slug:tool.slug,requested_scope:requestedScopes,input_summary:summary,status:"pending"}).select("id,run_id,tool_slug,requested_scope,input_summary,status,expires_at,created_at").single();
   if(ae)throw ae;
   const {error:ee}=await db.from("execution_events").insert({owner_uid:uid,run_id:run.id,event_type:"approval_requested",message:"Permission review requested. No tool execution is attached to this request.",metadata:{approval_id:approval.id,tool_slug:tool.slug}});
   if(ee)throw ee;return reply({approval,executionEnabled:false},201);
  }
  if(action==="list_tool_reviews"){
   const {data,error}=await db.from("approval_requests").select("id,run_id,tool_slug,requested_scope,input_summary,status,decision_note,decided_at,expires_at,created_at").eq("owner_uid",uid).order("created_at",{ascending:false}).limit(100);
   if(error)throw error;return reply({approvals:data??[]});
  }
  if(action==="decide_tool_review"){
   const approvalId=typeof body.approvalId==="string"?body.approvalId:"",decision=body.decision,note=typeof body.note==="string"?body.note.trim().slice(0,1000):"";
   if(!/^[0-9a-f-]{36}$/i.test(approvalId)||!["approved","denied"].includes(String(decision)))return reply({error:"Provide a valid approval and decision."},400);
   const {data:existing,error:le}=await db.from("approval_requests").select("id,run_id,tool_slug,status,expires_at").eq("id",approvalId).eq("owner_uid",uid).maybeSingle();
   if(le)throw le;if(!existing)return reply({error:"Approval request not found."},404);
   if(existing.status!=="pending")return reply({error:"This approval request has already been decided."},409);
   if(new Date(existing.expires_at).getTime()<=Date.now()){
    const {error:xe}=await db.from("approval_requests").update({status:"expired"}).eq("id",approvalId).eq("owner_uid",uid).eq("status","pending");if(xe)throw xe;
    return reply({error:"This approval request has expired."},410);
   }
   const {data:approval,error}=await db.from("approval_requests").update({status:decision,decision_note:note,decided_at:new Date().toISOString()}).eq("id",approvalId).eq("owner_uid",uid).eq("status","pending").select("id,run_id,tool_slug,requested_scope,status,decision_note,decided_at,expires_at").maybeSingle();
   if(error)throw error;if(!approval)return reply({error:"Approval request changed. Refresh and try again."},409);
   const {error:ee}=await db.from("execution_events").insert({owner_uid:uid,run_id:approval.run_id,event_type:"approval_decided",message:"Permission review decision recorded. Tool execution remains disabled.",metadata:{approval_id:approval.id,decision}});
   if(ee)throw ee;return reply({approval,executionEnabled:false});
  }

  return reply({error:"Unknown data operation."},400);
 }catch(error){console.error("Spark AI data operation failed",error instanceof Error?error.message:"unknown");return reply({error:"Spark AI data operation failed."},500)}
});