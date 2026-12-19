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
 if(action==="ensure_workspace_member"){
  const match=/^Bearer ([A-Za-z0-9._~-]+)$/.exec(request.headers.get("authorization")??"");
  if(!match)return reply({error:"Your session has expired. Sign in again."},401);
  let claims:Record<string,unknown>;
  try{
   const verified=await jwtVerify(match[1],jwks,{issuer,audience:FIREBASE_PROJECT_ID,algorithms:["RS256"],clockTolerance:5});
   claims=verified.payload as Record<string,unknown>;
  }catch{return reply({error:"Your session has expired. Sign in again."},401);}
  if(claims.sub!==uid)return reply({error:"Your account could not be verified."},401);
  const email=typeof claims.email==="string"?claims.email.trim().toLowerCase():"";
  if(!email||email.length>320||!email.includes("@"))return reply({error:"A valid account email is required to activate workspace access."},400);
  const {data:existing,error:existingError}=await db.from("workspace_members").select("member_uid,email,display_name,role,status").eq("workspace_key","spark-ai").eq("member_uid",uid).maybeSingle();
  if(existingError)throw existingError;
  if(existing){
   if(existing.status!=="active")return reply({error:"Your workspace membership is not active. Contact workspace support."},403);
   return reply({membership:{role:existing.role,status:existing.status},created:false});
  }
  const {data:emailOwner,error:emailOwnerError}=await db.from("workspace_members").select("member_uid,role,status").eq("workspace_key","spark-ai").eq("email",email).maybeSingle();
  if(emailOwnerError)throw emailOwnerError;
  if(emailOwner&&emailOwner.member_uid!==uid)return reply({error:"This email is already linked to another workspace identity. Contact workspace support."},409);
  const displayName=typeof claims.name==="string"?claims.name.trim().slice(0,120):"";
  const {data:created,error:createError}=await db.from("workspace_members").insert({
   workspace_key:"spark-ai",member_uid:uid,email,display_name:displayName,role:"member",status:"active"
  }).select("role,status").single();
  if(createError){
   if(createError.code==="23505"){
    const {data:raceWinner,error:raceError}=await db.from("workspace_members").select("member_uid,role,status").eq("workspace_key","spark-ai").eq("member_uid",uid).maybeSingle();
    if(raceError)throw raceError;
    if(raceWinner?.status==="active")return reply({membership:{role:raceWinner.role,status:raceWinner.status},created:false});
   }
   throw createError;
  }
  const {error:auditError}=await db.from("workspace_audit_log").insert({
   workspace_key:"spark-ai",actor_uid:uid,action:"workspace_member_auto_provisioned",target_uid:uid,
   metadata:{role:"member",source:"firebase_id_token"}
  });
  if(auditError)console.error("Workspace membership audit insert failed",auditError.message);
  return reply({membership:{role:created.role,status:created.status},created:true},201);
 }
 const userPortalActions=new Set(["list_shared_knowledge","get_shared_knowledge","list_support_tickets","get_support_ticket","create_support_ticket","reply_support_ticket","list_my_moderation_reports","get_my_moderation_report","create_moderation_report","list_verification_requests","get_verification_request","create_verification_request","create_verification_upload","confirm_verification_upload","withdraw_verification_request","resubmit_verification_request","get_settings","save_settings","save_preferences","list_conversations","create_conversation","get_conversation","archive_conversation","delete_conversation","restore_conversation","rename_conversation","list_saved_items","save_saved_item","update_saved_item","delete_saved_item","get_user_memory","set_user_memory_enabled","save_user_memory","delete_user_memory","clear_user_memory","get_model_policy","get_chat_status","prepare_chat","complete_chat","release_chat","save_assistant","list_workflows","save_workflow","list_workflow_versions","list_agents","save_agent"]);
 if(userPortalActions.has(action)){
  const {data:portalMember,error:portalMemberError}=await db.from("workspace_members").select("role,status").eq("workspace_key","spark-ai").eq("member_uid",uid).maybeSingle();
  if(portalMemberError)return reply({error:"User Portal membership could not be verified."},503);
  if(action==="get_model_policy"&&(!portalMember||portalMember.status!=="active"))return reply({error:"An active workspace membership is required to read model policy."},403);
  const sharedChatActions=new Set(["get_chat_status","list_conversations","create_conversation","get_conversation","archive_conversation","delete_conversation","restore_conversation","rename_conversation","prepare_chat","complete_chat","release_chat","save_assistant"]);
  const portalBoundChatActions=new Set(["prepare_chat","complete_chat","release_chat","save_assistant"]);
  if((portalMember?.role==="founder"||portalMember?.role==="admin")&&action!=="get_model_policy"&&!sharedChatActions.has(action))return reply({error:"This account must use its dedicated private portal. User Portal services are restricted to Standard and Premium accounts."},403);
  if(sharedChatActions.has(action)&&(!portalMember||portalMember.status!=="active"))return reply({error:"An active Spark AI workspace membership is required to use chat."},403);
  if(portalBoundChatActions.has(action)){
   const expectedPortal=portalMember?.role==="founder"?"founder":portalMember?.role==="admin"?"admin":"user";
   if(body.portal!==expectedPortal)return reply({error:"The requested chat portal does not match the verified workspace role."},403);
  }
  if(action==="list_shared_knowledge"){
   if(!portalMember||portalMember.role!=="member"||portalMember.status!=="active")return reply({error:"An active Standard or Premium workspace membership is required."},403);
   const {data:resources,error}=await db.from("shared_knowledge_resources").select("id,title,summary,category,tags,published_at,updated_at").eq("workspace_key","spark-ai").eq("status","published").order("published_at",{ascending:false}).limit(100);
   if(error)throw error;
   return reply({resources:resources??[]});
  }
  if(action==="get_shared_knowledge"){
   if(!portalMember||portalMember.role!=="member"||portalMember.status!=="active")return reply({error:"An active Standard or Premium workspace membership is required."},403);
   const id=typeof body.resourceId==="string"?body.resourceId:"";
   if(!/^[0-9a-f-]{36}$/i.test(id))return reply({error:"Invalid resource reference."},400);
   const {data:resource,error}=await db.from("shared_knowledge_resources").select("id,title,summary,category,tags,content_markdown,published_at,updated_at").eq("workspace_key","spark-ai").eq("status","published").eq("id",id).maybeSingle();
   if(error)throw error;if(!resource)return reply({error:"Published resource not found."},404);
   return reply({resource});
  }

 const supportActions=new Set(["list_support_tickets","get_support_ticket","create_support_ticket","reply_support_ticket"]);
 if(supportActions.has(action)){
  const {data:supportMember,error:supportMemberError}=await db.from("workspace_members").select("role,status").eq("workspace_key","spark-ai").eq("member_uid",uid).maybeSingle();
  if(supportMemberError)return reply({error:"Support membership could not be verified."},503);
  if(!supportMember||supportMember.role!=="member"||supportMember.status!=="active")return reply({error:"An active Standard or Premium workspace membership is required for Support Center access."},403);
 }
 const moderationActions=new Set(["list_my_moderation_reports","get_my_moderation_report","create_moderation_report"]);
 if(moderationActions.has(action)){
  const {data:moderationMember,error:moderationMemberError}=await db.from("workspace_members").select("role,status").eq("workspace_key","spark-ai").eq("member_uid",uid).maybeSingle();
  if(moderationMemberError)return reply({error:"Moderation membership could not be checked."},503);
  if(!moderationMember||moderationMember.role!=="member"||moderationMember.status!=="active")return reply({error:"An active Standard or Premium member account is required to submit or view reports."},403);
 }
 const verificationActions=new Set(["list_verification_requests","get_verification_request","create_verification_request","create_verification_upload","confirm_verification_upload","withdraw_verification_request","resubmit_verification_request"]);
 if(verificationActions.has(action)){
  const {data:verificationMember,error:verificationMemberError}=await db.from("workspace_members").select("role,status").eq("workspace_key","spark-ai").eq("member_uid",uid).maybeSingle();
  if(verificationMemberError)return reply({error:"Verification membership could not be checked."},503);
  if(!verificationMember||verificationMember.role!=="member"||verificationMember.status!=="active")return reply({error:"An active Standard or Premium member account is required for verification."},403);
 }
 }
 try{
  if(action==="bootstrap_founder"){
   const match=/^Bearer ([A-Za-z0-9._~-]+)$/.exec(request.headers.get("authorization")??"");
   if(!match)return reply({error:"Your session has expired. Sign in again."},401);
   let claims:Record<string,unknown>;
   try{
    const verified=await jwtVerify(match[1],jwks,{issuer,audience:FIREBASE_PROJECT_ID,algorithms:["RS256"],clockTolerance:5});
    claims=verified.payload as Record<string,unknown>;
   }catch{return reply({error:"Your session has expired. Sign in again."},401);}
   const tokenUid=typeof claims.sub==="string"?claims.sub:"";
   const tokenEmail=typeof claims.email==="string"?claims.email.trim().toLowerCase():"";
   if(tokenUid!==uid||claims.email_verified!==true||tokenEmail!=="phinehaseregae1@gmail.com"){
    return reply({error:"This verified account is not authorized for the initial Founder claim."},403);
   }
   const {data:existingFounder,error:founderError}=await db.from("workspace_members")
    .select("member_uid,email,display_name,role,status")
    .eq("workspace_key","spark-ai").eq("role","founder").maybeSingle();
   if(founderError)throw founderError;
   if(existingFounder){
    if(existingFounder.member_uid!==uid)return reply({error:"Workspace Founder ownership has already been claimed."},409);
    if(existingFounder.status!=="active")return reply({error:"Founder access is not active. Contact workspace support."},403);
    return reply({founder:{email:existingFounder.email,displayName:existingFounder.display_name,role:"founder",status:"active"},alreadyClaimed:true});
   }
   const {data:existingMember,error:memberError}=await db.from("workspace_members")
    .select("member_uid,role,status").eq("workspace_key","spark-ai").eq("member_uid",uid).maybeSingle();
   if(memberError)throw memberError;
   if(existingMember)return reply({error:"This account already has a workspace membership and cannot self-promote."},409);
   const displayName=typeof claims.name==="string"?claims.name.trim().slice(0,120):"";
   const {data:member,error:insertError}=await db.from("workspace_members").insert({
    workspace_key:"spark-ai",member_uid:uid,email:tokenEmail,display_name:displayName,role:"founder",status:"active"
   }).select("email,display_name,role,status").single();
   if(insertError){
    if(insertError.code==="23505"){
     const {data:raceWinner,error:raceError}=await db.from("workspace_members").select("member_uid,email,display_name,role,status").eq("workspace_key","spark-ai").eq("role","founder").maybeSingle();
     if(raceError)throw raceError;
     if(raceWinner?.member_uid===uid&&raceWinner.status==="active")return reply({founder:{email:raceWinner.email,displayName:raceWinner.display_name,role:"founder",status:"active"},alreadyClaimed:true});
     return reply({error:"Workspace Founder ownership has already been claimed."},409);
    }
    throw insertError;
   }
   const {error:auditError}=await db.from("workspace_audit_log").insert({
    workspace_key:"spark-ai",actor_uid:uid,action:"founder_bootstrapped",target_uid:uid,
    metadata:{role:"founder",email_verified:true,source:"firebase_id_token"}
   });
   if(auditError)throw auditError;
   return reply({founder:member,alreadyClaimed:false},201);
  }
  if(action==="get_settings"){
   const [{data,error},{data:preferences,error:preferencesError}]=await Promise.all([
    db.from("workspace_settings").select("workspace_name,theme,default_model,notifications,updated_at").eq("owner_uid",uid).maybeSingle(),
    db.from("user_preferences").select("display_name,response_style,tone,language,density,updated_at").eq("owner_uid",uid).maybeSingle()
   ]);
   if(error)throw error;if(preferencesError)throw preferencesError;
   return reply({settings:data??{workspace_name:"Spark AI Workspace",theme:"dark",default_model:"nvidia/nemotron-3.5-lightning-free",notifications:{securityAlerts:true,usageAlerts:true,productUpdates:false},updated_at:null},profile:{displayName:preferences?.display_name??""},personalization:{responseStyle:preferences?.response_style??"clear",tone:preferences?.tone??"balanced",language:preferences?.language??"en",density:preferences?.density??"comfortable"},preferencesUpdatedAt:preferences?.updated_at??null});
  }
  if(action==="save_settings"){
   const workspaceName=typeof body.workspaceName==="string"?body.workspaceName.trim():"";
   const defaultModel=typeof body.defaultModel==="string"?body.defaultModel:"";
   const allowedModels=["nvidia/nemotron-3.5-lightning-free","recursive/flint-v1.1","reflection/beam-contributor","groq/openai/gpt-oss-120b","subquadratic/subq-savant-1.4"];
   if(!workspaceName||workspaceName.length>80)return reply({error:"Workspace name must contain 1–80 characters."},400);
   const {data:modelPolicy,error:policyError}=await db.from("workspace_model_policy").select("allowed_model_ids,pricing_policy,paid_models_allowed,paid_fallbacks_allowed").eq("workspace_key","spark-ai").maybeSingle();
   if(policyError)throw policyError;
   const policyAllows=Array.isArray(modelPolicy?.allowed_model_ids)&&modelPolicy.allowed_model_ids.includes(defaultModel)&&modelPolicy?.pricing_policy==="free_only"&&modelPolicy?.paid_models_allowed!==true&&modelPolicy?.paid_fallbacks_allowed!==true;
   if(!allowedModels.includes(defaultModel)||!policyAllows)return reply({error:"Select a model approved by the current free-only workspace policy."},400);
   const incoming=body.notifications&&typeof body.notifications==="object"&&!Array.isArray(body.notifications)?body.notifications as Record<string,unknown>:{};
   const notifications={securityAlerts:incoming.securityAlerts!==false,usageAlerts:incoming.usageAlerts!==false,productUpdates:incoming.productUpdates===true};
   const record={owner_uid:uid,workspace_name:workspaceName,theme:"dark",default_model:defaultModel,notifications,updated_at:new Date().toISOString()};
   const {data,error}=await db.from("workspace_settings").upsert(record,{onConflict:"owner_uid"}).select("workspace_name,theme,default_model,notifications,updated_at").single();
   if(error)throw error;
   const profileName=typeof body.profileDisplayName==="string"?body.profileDisplayName.trim().slice(0,60):null;
   const incomingPrefs=body.personalization&&typeof body.personalization==="object"&&!Array.isArray(body.personalization)?body.personalization as Record<string,unknown>:null;
   if(profileName!==null||incomingPrefs){
    const {data:existing,error:existingError}=await db.from("user_preferences").select("display_name,response_style,tone,language,density").eq("owner_uid",uid).maybeSingle();if(existingError)throw existingError;
    const valid=(value:unknown,allowed:string[],fallback:string)=>typeof value==="string"&&allowed.includes(value)?value:fallback;
    const record={owner_uid:uid,display_name:profileName??existing?.display_name??"",response_style:valid(incomingPrefs?.responseStyle,["clear","detailed","step-by-step"],existing?.response_style??"clear"),tone:valid(incomingPrefs?.tone,["balanced","formal","friendly","direct","creative"],existing?.tone??"balanced"),language:valid(incomingPrefs?.language,["en","sw"],existing?.language??"en"),density:valid(incomingPrefs?.density,["comfortable","compact"],existing?.density??"comfortable"),updated_at:new Date().toISOString()};
    const {error:preferenceError}=await db.from("user_preferences").upsert(record,{onConflict:"owner_uid"});if(preferenceError)throw preferenceError;
   }
   const {data:preferences,error:preferencesError}=await db.from("user_preferences").select("display_name,response_style,tone,language,density,updated_at").eq("owner_uid",uid).maybeSingle();if(preferencesError)throw preferencesError;
   return reply({settings:data,profile:{displayName:preferences?.display_name??""},personalization:{responseStyle:preferences?.response_style??"clear",tone:preferences?.tone??"balanced",language:preferences?.language??"en",density:preferences?.density??"comfortable"},preferencesUpdatedAt:preferences?.updated_at??null});
  }
  if(action==="save_preferences"){
   const {data:existing,error:existingError}=await db.from("user_preferences").select("display_name,response_style,tone,language,density").eq("owner_uid",uid).maybeSingle();if(existingError)throw existingError;
   const valid=(value:unknown,allowed:string[],fallback:string)=>typeof value==="string"&&allowed.includes(value)?value:fallback;
   const profileName=typeof body.profileDisplayName==="string"?body.profileDisplayName.trim().slice(0,60):existing?.display_name??"";
   const prefs=body.personalization&&typeof body.personalization==="object"&&!Array.isArray(body.personalization)?body.personalization as Record<string,unknown>:{};
   const record={owner_uid:uid,display_name:profileName,response_style:valid(prefs.responseStyle,["clear","detailed","step-by-step"],existing?.response_style??"clear"),tone:valid(prefs.tone,["balanced","formal","friendly","direct","creative"],existing?.tone??"balanced"),language:valid(prefs.language,["en","sw"],existing?.language??"en"),density:valid(prefs.density,["comfortable","compact"],existing?.density??"comfortable"),updated_at:new Date().toISOString()};
   const {data,error}=await db.from("user_preferences").upsert(record,{onConflict:"owner_uid"}).select("display_name,response_style,tone,language,density,updated_at").single();if(error)throw error;
   return reply({profile:{displayName:data.display_name},personalization:{responseStyle:data.response_style,tone:data.tone,language:data.language,density:data.density},preferencesUpdatedAt:data.updated_at});
  }
  if(action==="get_usage"){
   const today=new Date().toISOString().slice(0,10),monthStart=today.slice(0,7)+"-01",start=new Date(Date.now()-29*86400000).toISOString().slice(0,10);
   const [{data,error},{data:entitlement,error:entitlementError},{data:modelRows,error:modelError}]=await Promise.all([
    db.from("usage_daily").select("usage_date,request_count,input_tokens,output_tokens").eq("owner_uid",uid).gte("usage_date",start).lte("usage_date",today).order("usage_date",{ascending:false}),
    db.from("account_entitlements").select("plan,ai_enabled").eq("owner_uid",uid).maybeSingle(),
    db.from("messages").select("model").eq("owner_uid",uid).eq("role","assistant").gte("created_at",new Date(Date.now()-29*86400000).toISOString()).not("model","is",null).limit(10000)
   ]);
   if(error)throw error;if(entitlementError)throw entitlementError;if(modelError)throw modelError;
   const rows=data??[],sum=(items:typeof rows)=>items.reduce((a,r)=>({requests:a.requests+Number(r.request_count||0),inputTokens:a.inputTokens+Number(r.input_tokens||0),outputTokens:a.outputTokens+Number(r.output_tokens||0)}),{requests:0,inputTokens:0,outputTokens:0});
   const {data:membership,error:membershipError}=await db.from("workspace_members").select("role,status").eq("workspace_key","spark-ai").eq("member_uid",uid).maybeSingle();
   if(membershipError)throw membershipError;
   const role=membership?.role==="founder"?"founder":membership?.role==="admin"?"admin":entitlement?.plan==="premium"?"premium":"free";
   const plan=role,limits=role==="founder"?{dailyRequests:null,monthlyRequests:null,maxInputTokens:8000,maxOutputTokens:1500}:role==="admin"?{dailyRequests:100,monthlyRequests:2000,maxInputTokens:8000,maxOutputTokens:1500}:role==="premium"?{dailyRequests:100,monthlyRequests:3000,maxInputTokens:8000,maxOutputTokens:1500}:{dailyRequests:10,monthlyRequests:200,maxInputTokens:4000,maxOutputTokens:768};
   const monthUsage=sum(rows.filter(r=>r.usage_date>=monthStart));
   const todayUsage=sum(rows.filter(r=>r.usage_date===today));
   const modelCounts=new Map<string,number>();for(const row of modelRows??[]){if(typeof row.model==="string")modelCounts.set(row.model,(modelCounts.get(row.model)??0)+1)}const modelUsage=[...modelCounts.entries()].map(([model,requests])=>({model,requests})).sort((a,b)=>b.requests-a.requests);
   return reply({plan,aiEnabled:entitlement?.ai_enabled??true,today:todayUsage,last30Days:sum(rows),month:monthUsage,modelUsage,limits,remaining:{dailyRequests:limits.dailyRequests===null?null:Math.max(0,limits.dailyRequests-todayUsage.requests),monthlyRequests:limits.monthlyRequests===null?null:Math.max(0,limits.monthlyRequests-monthUsage.requests)}});
  }
  if(action==="list_conversations"){const status=body.status==="archived"?"archived":"active";const {data,error}=await db.from("conversations").select("id,title,status,created_at,updated_at,last_message_at").eq("owner_uid",uid).eq("status",status).order("last_message_at",{ascending:false}).limit(100);if(error)throw error;return reply({conversations:data??[]})}
  if(action==="create_conversation"){const title=typeof body.title==="string"?body.title.trim().slice(0,120):"New conversation";const {data,error}=await db.from("conversations").insert({owner_uid:uid,title:title||"New conversation"}).select("id,title,status,created_at,updated_at,last_message_at").single();if(error)throw error;return reply({conversation:data},201)}
  if(action==="get_conversation"){const id=typeof body.conversationId==="string"?body.conversationId:"";if(!/^[0-9a-f-]{36}$/i.test(id))return reply({error:"Invalid conversation."},400);let query=db.from("conversations").select("id,title,status,created_at,updated_at,last_message_at").eq("id",id).eq("owner_uid",uid);if(body.includeArchived!==true)query=query.eq("status","active");const {data:conversation,error}=await query.maybeSingle();if(error)throw error;if(!conversation)return reply({error:"Conversation not found."},404);const {data:messages,error:me}=await db.from("messages").select("id,role,content,model,created_at").eq("conversation_id",id).eq("owner_uid",uid).order("created_at",{ascending:true}).limit(100);if(me)throw me;return reply({conversation,messages:messages??[]})}
  if(action==="archive_conversation"){const id=typeof body.conversationId==="string"?body.conversationId:"";if(!/^[0-9a-f-]{36}$/i.test(id))return reply({error:"Invalid conversation."},400);const {data,error}=await db.from("conversations").update({status:"archived",updated_at:new Date().toISOString()}).eq("id",id).eq("owner_uid",uid).eq("status","active").select("id").maybeSingle();if(error)throw error;if(!data)return reply({error:"Conversation not found."},404);return reply({archived:true})}
  if(action==="delete_conversation"){const id=typeof body.conversationId==="string"?body.conversationId:"";if(!/^[0-9a-f-]{36}$/i.test(id))return reply({error:"Invalid conversation."},400);const {data,error}=await db.rpc("delete_conversation_for_owner",{p_owner_uid:uid,p_conversation_id:id});if(error)throw error;if(data!==true)return reply({error:"Conversation not found."},404);return reply({deleted:true})}
  if(action==="restore_conversation"){const id=typeof body.conversationId==="string"?body.conversationId:"";if(!/^[0-9a-f-]{36}$/i.test(id))return reply({error:"Invalid conversation."},400);const {data,error}=await db.from("conversations").update({status:"active",updated_at:new Date().toISOString()}).eq("id",id).eq("owner_uid",uid).eq("status","archived").select("id,title,status,updated_at,last_message_at").maybeSingle();if(error)throw error;if(!data)return reply({error:"Archived conversation not found."},404);return reply({conversation:data,restored:true})}
  if(action==="rename_conversation"){const id=typeof body.conversationId==="string"?body.conversationId:"",title=typeof body.title==="string"?body.title.trim().slice(0,120):"";if(!/^[0-9a-f-]{36}$/i.test(id)||!title)return reply({error:"Provide a valid conversation and a title."},400);const {data,error}=await db.from("conversations").update({title,updated_at:new Date().toISOString()}).eq("id",id).eq("owner_uid",uid).in("status",["active","archived"]).select("id,title,status,updated_at,last_message_at").maybeSingle();if(error)throw error;if(!data)return reply({error:"Conversation not found."},404);return reply({conversation:data})}
  if(action==="list_saved_items"){
   const {data,error}=await db.from("saved_items").select("id,title,content,conversation_id,model,created_at,updated_at").eq("owner_uid",uid).order("created_at",{ascending:false}).limit(100);
   if(error)throw error;return reply({items:data??[],maxItems:100});
  }
  if(action==="save_saved_item"){
   const content=typeof body.content==="string"?body.content.trim():"",title=typeof body.title==="string"?body.title.trim():content.split("\n")[0].slice(0,120)||"Saved response",conversationId=typeof body.conversationId==="string"?body.conversationId:"",model=typeof body.model==="string"?body.model.slice(0,128):null;
   if(!content||content.length>12000||!title||title.length>120)return reply({error:"Saved item title must be 1–120 characters and content 1–12,000 characters."},400);
   if(conversationId){
    if(!/^[0-9a-f-]{36}$/i.test(conversationId))return reply({error:"Invalid source conversation."},400);
    const {data:conversation,error:conversationError}=await db.from("conversations").select("id").eq("id",conversationId).eq("owner_uid",uid).maybeSingle();
    if(conversationError)throw conversationError;if(!conversation)return reply({error:"Source conversation not found."},404);
   }
   const {count,error:countError}=await db.from("saved_items").select("id",{count:"exact",head:true}).eq("owner_uid",uid);
   if(countError)throw countError;if((count??0)>=100)return reply({error:"You can save up to 100 items. Delete an existing item first."},409);
   const {data,error}=await db.from("saved_items").insert({owner_uid:uid,conversation_id:conversationId||null,title,content,model}).select("id,title,content,conversation_id,model,created_at,updated_at").single();
   if(error)throw error;return reply({item:data},201);
  }
  if(action==="update_saved_item"){
   const id=typeof body.id==="string"?body.id:"",title=typeof body.title==="string"?body.title.trim():"";
   if(!/^[0-9a-f-]{36}$/i.test(id)||!title||title.length>120)return reply({error:"Provide a valid saved item and a title of 1–120 characters."},400);
   const {data,error}=await db.from("saved_items").update({title,updated_at:new Date().toISOString()}).eq("id",id).eq("owner_uid",uid).select("id,title,content,conversation_id,model,created_at,updated_at").maybeSingle();
   if(error)throw error;if(!data)return reply({error:"Saved item not found."},404);return reply({item:data});
  }
  if(action==="delete_saved_item"){
   const id=typeof body.id==="string"?body.id:"";
   if(!/^[0-9a-f-]{36}$/i.test(id))return reply({error:"Invalid saved item."},400);
   const {data,error}=await db.from("saved_items").delete().eq("id",id).eq("owner_uid",uid).select("id").maybeSingle();
   if(error)throw error;if(!data)return reply({error:"Saved item not found."},404);return reply({deleted:true});
  }
  if(action==="get_user_memory"){
   const [{data:settings,error:settingsError},{data:items,error:itemsError}]=await Promise.all([
    db.from("user_memory_settings").select("memory_enabled").eq("owner_uid",uid).maybeSingle(),
    db.from("user_memory_items").select("id,title,category,content,created_at,updated_at").eq("owner_uid",uid).order("updated_at",{ascending:false}).limit(20)
   ]);
   if(settingsError)throw settingsError;if(itemsError)throw itemsError;
   return reply({memoryEnabled:settings?.memory_enabled===true,items:items??[],maxItems:20,maxContentCharacters:2000});
  }
  if(action==="set_user_memory_enabled"){
   if(typeof body.enabled!=="boolean")return reply({error:"Memory enabled must be a boolean."},400);
   const {data,error}=await db.from("user_memory_settings").upsert({owner_uid:uid,memory_enabled:body.enabled,updated_at:new Date().toISOString()},{onConflict:"owner_uid"}).select("memory_enabled").single();
   if(error)throw error;return reply({memoryEnabled:data.memory_enabled});
  }
  if(action==="save_user_memory"){
   const id=typeof body.id==="string"?body.id:"",title=typeof body.title==="string"?body.title.trim():"",content=typeof body.content==="string"?body.content.trim():"",category=typeof body.category==="string"?body.category:"other";
   const categories=["learning","projects","tools","preferences","work","other"];
   if(!title||title.length>80||!content||content.length>2000||!categories.includes(category))return reply({error:"Memory title, category or content is invalid. Titles allow 1–80 characters and content allows 1–2,000 characters."},400);
   if(id){
    if(!/^[0-9a-f-]{36}$/i.test(id))return reply({error:"Invalid memory item."},400);
    const {data,error}=await db.from("user_memory_items").update({title,category,content,updated_at:new Date().toISOString()}).eq("id",id).eq("owner_uid",uid).select("id,title,category,content,created_at,updated_at").maybeSingle();
    if(error)throw error;if(!data)return reply({error:"Memory item not found."},404);return reply({item:data});
   }
   const {count,error:countError}=await db.from("user_memory_items").select("id",{count:"exact",head:true}).eq("owner_uid",uid);
   if(countError)throw countError;if((count??0)>=20)return reply({error:"You can save up to 20 memory items. Edit or delete an existing item first."},409);
   const {data,error}=await db.from("user_memory_items").insert({owner_uid:uid,title,category,content}).select("id,title,category,content,created_at,updated_at").single();
   if(error)throw error;return reply({item:data},201);
  }
  if(action==="delete_user_memory"){
   const id=typeof body.memoryId==="string"?body.memoryId:"";
   if(!/^[0-9a-f-]{36}$/i.test(id))return reply({error:"Invalid memory item."},400);
   const {data,error}=await db.from("user_memory_items").delete().eq("id",id).eq("owner_uid",uid).select("id").maybeSingle();
   if(error)throw error;if(!data)return reply({error:"Memory item not found."},404);return reply({deleted:true});
  }
  if(action==="clear_user_memory"){
   const {error}=await db.from("user_memory_items").delete().eq("owner_uid",uid);if(error)throw error;
   const {error:settingsError}=await db.from("user_memory_settings").upsert({owner_uid:uid,memory_enabled:false,updated_at:new Date().toISOString()},{onConflict:"owner_uid"});
   if(settingsError)throw settingsError;return reply({cleared:true,memoryEnabled:false});
  }
  if(action==="get_model_policy"){
   const {data:policy,error}=await db.from("workspace_model_policy").select("allowed_model_ids,pricing_policy,paid_models_allowed,paid_fallbacks_allowed,external_execution_enabled").eq("workspace_key","spark-ai").maybeSingle();
   if(error)throw error;
   return reply({allowedModelIds:Array.isArray(policy?.allowed_model_ids)?policy.allowed_model_ids.filter((id):id is string=>typeof id==="string"):[],pricingPolicy:policy?.pricing_policy??"free_only",paidModelsAllowed:policy?.paid_models_allowed===true,paidFallbacksAllowed:policy?.paid_fallbacks_allowed===true,externalExecutionEnabled:policy?.external_execution_enabled===true});
  }
  if(action==="get_chat_status"){
   const {data:controls,error}=await db.from("workspace_platform_controls").select("chat_enabled_override,emergency_lockdown").eq("workspace_key","spark-ai").maybeSingle();
   if(error)throw error;
   return reply({chatEnabled:controls?.chat_enabled_override===true&&controls?.emergency_lockdown!==true,emergencyLockdown:controls?.emergency_lockdown===true});
  }
  if(action==="prepare_chat"){
   const requestedModel=typeof body.model==="string"?body.model:"";
   const allowedModelIds=["nvidia/nemotron-3.5-lightning-free","recursive/flint-v1.1","reflection/beam-contributor","groq/openai/gpt-oss-120b","subquadratic/subq-savant-1.4"];
   const {data:modelPolicy,error:policyError}=await db.from("workspace_model_policy").select("allowed_model_ids,pricing_policy,paid_models_allowed,paid_fallbacks_allowed").eq("workspace_key","spark-ai").maybeSingle();
   if(policyError)throw policyError;
   const policyAllows=Array.isArray(modelPolicy?.allowed_model_ids)&&modelPolicy.allowed_model_ids.includes(requestedModel)&&modelPolicy?.pricing_policy==="free_only"&&modelPolicy?.paid_models_allowed!==true&&modelPolicy?.paid_fallbacks_allowed!==true;
   if(!allowedModelIds.includes(requestedModel)||!policyAllows)return reply({error:"This model is not approved by the current workspace policy."},403);
   const id=typeof body.conversationId==="string"?body.conversationId:"",message=typeof body.message==="string"?body.message.trim():"";
   if(!/^[0-9a-f-]{36}$/i.test(id)||!message||message.length>12000)return reply({error:"Provide a valid conversation and a message of up to 12,000 characters."},400);
   const {data:conversation,error:ce}=await db.from("conversations").select("id,title").eq("id",id).eq("owner_uid",uid).eq("status","active").maybeSingle();
   if(ce)throw ce;if(!conversation)return reply({error:"Conversation not found."},404);
   if(body.portal==="user"){const {data:portalMembership,error:portalMembershipError}=await db.from("workspace_members").select("role").eq("workspace_key","spark-ai").eq("member_uid",uid).eq("status","active").maybeSingle();if(portalMembershipError)throw portalMembershipError;if(portalMembership?.role==="founder"||portalMembership?.role==="admin")return reply({error:"This account must use its separate private portal. User Portal chat is restricted to Standard and Premium accounts."},403);}
   const {data:history,error:he}=await db.from("messages").select("role,content").eq("conversation_id",id).eq("owner_uid",uid).order("created_at",{ascending:false}).limit(20);
   if(he)throw he;
   const historyRows=(history??[]).reverse(),contextCharacters=Number.isFinite(body.contextCharacters)?Math.min(20000,Math.max(0,Math.floor(Number(body.contextCharacters)))):0,estimated=Math.ceil((message.length+historyRows.reduce((n,r)=>n+r.content.length,0)+contextCharacters+260)/4);
   const {data:reservation,error:re}=await db.rpc("reserve_chat_quota",{p_owner_uid:uid,p_estimated_input_tokens:estimated,p_environment_enabled:body.environmentEnabled===true});
   if(re)throw re;
   if(!reservation?.allowed){
    const status=["daily_limit","monthly_limit","workspace_daily_limit","workspace_monthly_limit","workspace_input_token_limit","workspace_output_token_limit"].includes(reservation?.reason)?429:reservation?.reason==="access_suspended"?403:reservation?.reason==="input_limit"?413:reservation?.reason==="platform_lockdown"||reservation?.reason==="chat_disabled"?503:400;
    return reply({error:reservation?.reason==="daily_limit"?"Daily request allowance reached.":reservation?.reason==="monthly_limit"?"Monthly request allowance reached.":reservation?.reason==="access_suspended"?"Spark AI access is suspended.":reservation?.reason==="input_limit"?"This conversation exceeds your plan's input-token allowance.":reservation?.reason==="platform_lockdown"?"Spark AI is temporarily unavailable during an emergency platform lockdown.":reservation?.reason==="chat_disabled"?"Spark AI chat is currently disabled by the workspace owner.":reservation?.reason?.startsWith("workspace_")?"The workspace usage limit has been reached.":"This request could not be reserved.",reason:reservation?.reason,plan:reservation?.plan,limits:{daily:reservation?.dailyLimit,monthly:reservation?.monthlyLimit,input:reservation?.maxInputTokens}},status);
   }
   const {error:se}=await db.from("messages").insert({conversation_id:id,owner_uid:uid,role:"user",content:message});
   if(se){await db.rpc("release_chat_reservation",{p_owner_uid:uid,p_reservation_id:reservation.reservationId});throw se;}
   return reply({conversation,history:historyRows,reservationId:reservation.reservationId,plan:reservation.plan,maxOutputTokens:reservation.maxOutputTokens,remaining:{dailyRequests:reservation.dailyLimit===null?null:Math.max(0,reservation.dailyLimit-reservation.dailyUsed),monthlyRequests:reservation.monthlyLimit===null?null:Math.max(0,reservation.monthlyLimit-reservation.monthlyUsed)}});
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
  if(action==="save_assistant"){const id=typeof body.conversationId==="string"?body.conversationId:"",content=typeof body.content==="string"?body.content.trim().slice(0,24000):"",model=typeof body.model==="string"?body.model.slice(0,160):null;const allowedModelIds=["nvidia/nemotron-3.5-lightning-free","recursive/flint-v1.1","reflection/beam-contributor","groq/openai/gpt-oss-120b","subquadratic/subq-savant-1.4"];if(!model||!allowedModelIds.includes(model))return reply({error:"This assistant model is not approved for this workspace."},403);const {data:modelPolicy,error:policyError}=await db.from("workspace_model_policy").select("allowed_model_ids,pricing_policy,paid_models_allowed,paid_fallbacks_allowed").eq("workspace_key","spark-ai").maybeSingle();if(policyError)throw policyError;const policyAllows=Array.isArray(modelPolicy?.allowed_model_ids)&&modelPolicy.allowed_model_ids.includes(model)&&modelPolicy?.pricing_policy==="free_only"&&modelPolicy?.paid_models_allowed!==true&&modelPolicy?.paid_fallbacks_allowed!==true;if(!policyAllows)return reply({error:"This assistant model is no longer approved by workspace policy."},403);if(!/^[0-9a-f-]{36}$/i.test(id)||!content)return reply({error:"Invalid assistant message."},400);const {data:conversation,error:ce}=await db.from("conversations").select("id,title").eq("id",id).eq("owner_uid",uid).eq("status","active").maybeSingle();if(ce)throw ce;if(!conversation)return reply({error:"Conversation not found."},404);const {error:se}=await db.from("messages").insert({conversation_id:id,owner_uid:uid,role:"assistant",content,model});if(se)throw se;const now=new Date().toISOString(),title=conversation.title==="New conversation"&&typeof body.firstUserMessage==="string"?(body.firstUserMessage.trim().slice(0,80)||conversation.title):conversation.title;const {error:ue}=await db.from("conversations").update({title,updated_at:now,last_message_at:now}).eq("id",id).eq("owner_uid",uid);if(ue)throw ue;const inputTokens=Number.isFinite(Number(body.inputTokens))?Math.max(0,Math.min(10000000,Math.trunc(Number(body.inputTokens)))):0;const outputTokens=Number.isFinite(Number(body.outputTokens))?Math.max(0,Math.min(10000000,Math.trunc(Number(body.outputTokens)))):0;return reply({saved:true})}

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
    if(error)throw error;
    const {error:versionError}=await db.from("workflow_versions").insert({owner_uid:uid,workflow_id:data.id,version:data.version,name:data.name,description:data.description,definition:data.definition});
    if(versionError)throw versionError;
    return reply({workflow:data});
   }
   const {data,error}=await db.from("workflow_definitions").insert({...record,owner_uid:uid}).select("id,name,description,version,status,definition,created_at,updated_at").single();
   if(error)throw error;
   const {error:versionError}=await db.from("workflow_versions").insert({owner_uid:uid,workflow_id:data.id,version:data.version,name:data.name,description:data.description,definition:data.definition});
   if(versionError)throw versionError;
   return reply({workflow:data},201);
  }
  if(action==="list_workflow_versions"){
   const workflowId=typeof body.workflowId==="string"?body.workflowId:"";
   if(!/^[0-9a-f-]{36}$/i.test(workflowId))return reply({error:"Invalid workflow ID."},400);
   const {data:workflow,error:we}=await db.from("workflow_definitions").select("id").eq("id",workflowId).eq("owner_uid",uid).maybeSingle();
   if(we)throw we;if(!workflow)return reply({error:"Workflow not found."},404);
   const {data,error}=await db.from("workflow_versions").select("id,workflow_id,version,name,description,definition,created_at").eq("workflow_id",workflowId).eq("owner_uid",uid).order("version",{ascending:false}).limit(100);
   if(error)throw error;return reply({versions:data??[]});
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
   if(!inputSchema||typeof inputSchema!=="object"||Array.isArray(inputSchema))return reply({error:"Use a restricted object input schema with additionalProperties=false and at most 20 fields."},400);
   const schema=inputSchema as Record<string,unknown>;
   const properties=schema.properties;
   if(schema.type!=="object"||schema.additionalProperties!==false||!properties||typeof properties!=="object"||Array.isArray(properties)||Object.keys(properties).length>20)return reply({error:"Use a restricted object input schema with additionalProperties=false and at most 20 fields."},400);
   const allowedTypes=new Set(["string","number","integer","boolean"]),allowedFieldKeys=new Set(["type","description","enum","minimum","maximum","minLength","maxLength"]);
   for(const [key,field] of Object.entries(properties as Record<string,unknown>)){
    if(!/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/.test(key)||!field||typeof field!=="object"||Array.isArray(field))return reply({error:"The input schema contains an invalid field."},400);
    const spec=field as Record<string,unknown>;if(typeof spec.type!=="string"||!allowedTypes.has(spec.type)||Object.keys(spec).some((k:string)=>!allowedFieldKeys.has(k)))return reply({error:"Only simple string, number, integer and boolean fields are supported."},400);
    if(spec.description!==undefined&&(typeof spec.description!=="string"||spec.description.length>240))return reply({error:"A field description is too long."},400);
    if(spec.enum!==undefined&&(!Array.isArray(spec.enum)||spec.enum.length>20||spec.enum.some(v=>!["string","number","boolean"].includes(typeof v))))return reply({error:"A field enum is invalid."},400);
   }
   const required=schema.required;
   if(required!==undefined&&(!Array.isArray(required)||required.some((k:unknown)=>typeof k!=="string"||!(k in properties))))return reply({error:"Required fields must match declared input properties."},400);
   if(JSON.stringify(schema).length>12000)return reply({error:"The input schema is too large."},413);
   const cleanSchema={type:"object",properties,required:Array.isArray(required)?required:[],additionalProperties:false};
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


  if(action==="list_execution_history"){
   const {data:runs,error}=await db.from("agent_runs").select("id,agent_id,workflow_id,status,input,output,error_code,started_at,finished_at,cancel_requested_at,created_at").eq("owner_uid",uid).order("created_at",{ascending:false}).limit(100);
   if(error)throw error;const ids=(runs??[]).map((r)=>r.id);let events:unknown[]=[];
   if(ids.length){const {data,error:ev}=await db.from("execution_events").select("id,run_id,event_type,message,metadata,created_at").eq("owner_uid",uid).in("run_id",ids).order("created_at",{ascending:true}).limit(1000);if(ev)throw ev;events=data??[];}
   return reply({runs:runs??[],events});
  }
  if(action==="cancel_execution"){
   const runId=typeof body.runId==="string"?body.runId:"";if(!/^[0-9a-f-]{36}$/i.test(runId))return reply({error:"Invalid run ID."},400);
   const {data:run,error:re}=await db.from("agent_runs").select("id,status,input").eq("id",runId).eq("owner_uid",uid).maybeSingle();
   if(re)throw re;if(!run)return reply({error:"Run not found."},404);
   if(!["queued","waiting_approval"].includes(run.status))return reply({error:"Only queued or approval-waiting records can be cancelled. Running work has no active executor."},409);
   const {data:updated,error}=await db.from("agent_runs").update({status:"cancelled",cancel_requested_at:new Date().toISOString(),finished_at:new Date().toISOString()}).eq("id",runId).eq("owner_uid",uid).in("status",["queued","waiting_approval"]).select("id,status").maybeSingle();
   if(error)throw error;if(!updated)return reply({error:"Run status changed. Refresh and retry."},409);
   await db.from("approval_requests").update({status:"cancelled",decision_note:"Cancelled by owner.",decided_at:new Date().toISOString()}).eq("run_id",runId).eq("owner_uid",uid).eq("status","pending");
   const {error:ee}=await db.from("execution_events").insert({owner_uid:uid,run_id:runId,event_type:"cancel_requested",message:"Owner cancelled this review-only run. No tool execution occurred.",metadata:{cancelled:true}});if(ee)throw ee;
   return reply({run:updated,executionEnabled:false});
  }
  if(action==="list_evaluation_cases"){
   const {data,error}=await db.from("evaluation_cases").select("id,name,input,expected,criteria,created_at,updated_at").eq("owner_uid",uid).order("updated_at",{ascending:false}).limit(100);
   if(error)throw error;return reply({cases:data??[]});
  }
  if(action==="save_evaluation_case"){
   const id=typeof body.id==="string"?body.id:"",name=typeof body.name==="string"?body.name.trim().slice(0,120):"",input=body.input,expected=body.expected,criteria=body.criteria;
   const valid=(v:unknown)=>!!v&&typeof v==="object"&&!Array.isArray(v)&&JSON.stringify(v).length<=20000;
   if(!name||!valid(input)||!valid(expected)||!valid(criteria))return reply({error:"Provide a name and valid JSON objects for input, expected output and criteria (20 KB each max)."},400);
   const record={name,input,expected,criteria,updated_at:new Date().toISOString()};
   if(id){if(!/^[0-9a-f-]{36}$/i.test(id))return reply({error:"Invalid evaluation case ID."},400);const {data,error}=await db.from("evaluation_cases").update(record).eq("id",id).eq("owner_uid",uid).select("id,name,input,expected,criteria,created_at,updated_at").maybeSingle();if(error)throw error;if(!data)return reply({error:"Evaluation case not found."},404);return reply({case:data});}
   const {data,error}=await db.from("evaluation_cases").insert({...record,owner_uid:uid}).select("id,name,input,expected,criteria,created_at,updated_at").single();if(error)throw error;return reply({case:data},201);
  }
  if(action==="list_evaluation_runs"){
   const {data,error}=await db.from("evaluation_runs").select("id,agent_id,status,summary,created_at,finished_at").eq("owner_uid",uid).order("created_at",{ascending:false}).limit(100);
   if(error)throw error;return reply({runs:data??[]});
  }
  if(action==="create_evaluation_run"){
   const caseIds=body.caseIds;if(!Array.isArray(caseIds)||caseIds.length<1||caseIds.length>50||caseIds.some((x)=>typeof x!=="string"||!/^[0-9a-f-]{36}$/i.test(x))||new Set(caseIds).size!==caseIds.length)return reply({error:"Select between 1 and 50 unique evaluation cases."},400);
   const {data:cases,error:ce}=await db.from("evaluation_cases").select("id,name").eq("owner_uid",uid).in("id",caseIds);if(ce)throw ce;if((cases??[]).length!==caseIds.length)return reply({error:"One or more evaluation cases were not found."},404);
   const {data:run,error}=await db.from("evaluation_runs").insert({owner_uid:uid,status:"queued",summary:{mode:"manual_review",case_count:cases.length,case_ids:caseIds,execution_enabled:false}}).select("id,agent_id,status,summary,created_at,finished_at").single();if(error)throw error;
   const rows=caseIds.map((caseId)=>({owner_uid:uid,evaluation_run_id:run.id,case_id:caseId,passed:null,actual:{},notes:"Awaiting manual review."}));
   const {error:re}=await db.from("evaluation_results").insert(rows);if(re)throw re;return reply({run,executionEnabled:false},201);
  }
  if(action==="record_evaluation_result"){
   const runId=typeof body.runId==="string"?body.runId:"",caseId=typeof body.caseId==="string"?body.caseId:"",passed=body.passed,score=body.score,actual=body.actual,notes=typeof body.notes==="string"?body.notes.trim().slice(0,2000):"";
   if(!/^[0-9a-f-]{36}$/i.test(runId)||!/^[0-9a-f-]{36}$/i.test(caseId)||typeof passed!=="boolean"||typeof score!=="number"||!Number.isFinite(score)||score<0||score>100||!actual||typeof actual!=="object"||Array.isArray(actual)||JSON.stringify(actual).length>20000)return reply({error:"Provide valid case result details and a score from 0 to 100."},400);
   const {data:run,error:re}=await db.from("evaluation_runs").select("id,status").eq("id",runId).eq("owner_uid",uid).maybeSingle();if(re)throw re;if(!run)return reply({error:"Evaluation run not found."},404);
   const {data:result,error}=await db.from("evaluation_results").update({passed,score,actual,notes}).eq("evaluation_run_id",runId).eq("case_id",caseId).eq("owner_uid",uid).select("id,case_id,passed,score,actual,notes").maybeSingle();if(error)throw error;if(!result)return reply({error:"Evaluation case result not found."},404);
   const {data:remaining,error:ce}=await db.from("evaluation_results").select("id").eq("evaluation_run_id",runId).eq("owner_uid",uid).is("passed",null);if(ce)throw ce;
   if((remaining??[]).length===0){const {error:ue}=await db.from("evaluation_runs").update({status:"completed",finished_at:new Date().toISOString(),summary:{mode:"manual_review",completed:true,execution_enabled:false}}).eq("id",runId).eq("owner_uid",uid);if(ue)throw ue;}
   return reply({result,remaining:(remaining??[]).length,executionEnabled:false});
  }
  if(action==="get_evaluation_results"){
   const runId=typeof body.runId==="string"?body.runId:"";if(!/^[0-9a-f-]{36}$/i.test(runId))return reply({error:"Invalid evaluation run ID."},400);
   const {data:run,error:re}=await db.from("evaluation_runs").select("id,status,summary,created_at,finished_at").eq("id",runId).eq("owner_uid",uid).maybeSingle();if(re)throw re;if(!run)return reply({error:"Evaluation run not found."},404);
   const {data,error}=await db.from("evaluation_results").select("id,case_id,passed,score,actual,notes,created_at").eq("evaluation_run_id",runId).eq("owner_uid",uid).order("created_at");if(error)throw error;
   const ids=(data??[]).map((x)=>x.case_id).filter(Boolean);let cases:unknown[]=[];if(ids.length){const {data:cs,error:xe}=await db.from("evaluation_cases").select("id,name,input,expected,criteria").eq("owner_uid",uid).in("id",ids);if(xe)throw xe;cases=cs??[];}
   return reply({run,results:data??[],cases});
  }


  if(action==="list_my_moderation_reports"){
   const {data,error}=await db.from("moderation_reports").select("id,category,source_type,source_label,description,status,created_at,updated_at").eq("workspace_key","spark-ai").eq("reporter_uid",uid).order("created_at",{ascending:false}).limit(50);
   if(error)throw error;return reply({reports:data??[]});
  }
  if(action==="get_my_moderation_report"){
   const reportId=typeof body.reportId==="string"?body.reportId:"";if(!/^[0-9a-f-]{36}$/i.test(reportId))return reply({error:"Invalid report."},400);
   const {data:report,error}=await db.from("moderation_reports").select("id,category,source_type,source_label,reported_excerpt,description,status,created_at,updated_at").eq("workspace_key","spark-ai").eq("reporter_uid",uid).eq("id",reportId).maybeSingle();
   if(error)throw error;if(!report)return reply({error:"Report not found."},404);return reply({report});
  }
  if(action==="create_moderation_report"){
   const categories=["harassment","hate_or_discrimination","sexual_content","violence","self_harm","privacy","spam_or_abuse","misinformation","other"];
   const sources=["assistant_response","ai_studio_output","agent_output","other"];
   const category=typeof body.category==="string"?body.category:"",sourceType=typeof body.sourceType==="string"?body.sourceType:"other";
   const sourceLabel=typeof body.sourceLabel==="string"?body.sourceLabel.trim():"",excerpt=typeof body.excerpt==="string"?body.excerpt.trim():"",description=typeof body.description==="string"?body.description.trim():"";
   if(!categories.includes(category)||!sources.includes(sourceType)||sourceLabel.length>160||excerpt.length>5000||description.length<10||description.length>3000)return reply({error:"Provide a valid report category, source, and description (10–3,000 characters)."},400);
   const {data:created,error}=await db.rpc("create_moderation_report",{p_reporter_uid:uid,p_category:category,p_source_type:sourceType,p_source_label:sourceLabel,p_excerpt:excerpt,p_description:description});
   if(error){if(error.message?.includes("moderation_rate_limit"))return reply({error:"You can submit up to five reports in a 24-hour period."},429);throw error;}
   const report=Array.isArray(created)?created[0]:created;
   if(!report)return reply({error:"The moderation report could not be created."},500);
   return reply({report},201);
  }
  if(action==="list_support_tickets"){
   const {data,error}=await db.from("support_tickets").select("id,subject,category,status,created_at,updated_at,last_message_at").eq("workspace_key","spark-ai").eq("owner_uid",uid).order("updated_at",{ascending:false}).limit(50);
   if(error)throw error;return reply({tickets:data??[]});
  }
  if(action==="get_support_ticket"){
   const ticketId=typeof body.ticketId==="string"?body.ticketId:"";if(!/^[0-9a-f-]{36}$/i.test(ticketId))return reply({error:"Invalid support ticket."},400);
   const {data:ticket,error:te}=await db.from("support_tickets").select("id,subject,category,status,created_at,updated_at,last_message_at").eq("id",ticketId).eq("workspace_key","spark-ai").eq("owner_uid",uid).maybeSingle();
   if(te)throw te;if(!ticket)return reply({error:"Support ticket not found."},404);
   const {data:messages,error}=await db.from("support_ticket_messages").select("id,author_role,body,created_at").eq("ticket_id",ticketId).eq("owner_uid",uid).eq("is_internal",false).order("created_at",{ascending:true}).limit(100);
   if(error)throw error;return reply({ticket,messages:messages??[]});
  }
  if(action==="create_support_ticket"){
   const subject=typeof body.subject==="string"?body.subject.trim():"",category=typeof body.category==="string"?body.category:"other",message=typeof body.message==="string"?body.message.trim():"";
   if(subject.length<4||subject.length>140||message.length<1||message.length>10000||!["account","billing","technical","knowledge_base","other"].includes(category))return reply({error:"Provide a subject (4–140 characters), a valid category, and a message (up to 10,000 characters)."},400);
   const {data:rows,error}=await db.rpc("create_support_ticket_atomic",{p_owner_uid:uid,p_subject:subject,p_category:category,p_message:message});
   if(error){if(error.message?.includes("invalid_support_ticket"))return reply({error:"Provide a valid subject, category and message."},400);throw error;}
   const ticket=Array.isArray(rows)?rows[0]:rows;if(!ticket)return reply({error:"Support ticket could not be created."},500);
   return reply({ticket},201);
  }
  if(action==="reply_support_ticket"){
   const ticketId=typeof body.ticketId==="string"?body.ticketId:"",message=typeof body.message==="string"?body.message.trim():"";
   if(!/^[0-9a-f-]{36}$/i.test(ticketId)||message.length<1||message.length>10000)return reply({error:"Provide a valid ticket and message (up to 10,000 characters)."},400);
   const {data:rows,error}=await db.rpc("reply_support_ticket_atomic",{p_actor_uid:uid,p_ticket_id:ticketId,p_message:message});
   if(error){if(error.message?.includes("support_ticket_not_found"))return reply({error:"Support ticket not found."},404);if(error.message?.includes("support_ticket_closed"))return reply({error:"This ticket is closed. Create a new ticket if you still need help."},409);if(error.message?.includes("invalid_support_reply"))return reply({error:"Provide a valid support reply."},400);throw error;}
   const ticket=Array.isArray(rows)?rows[0]:rows;if(!ticket)return reply({error:"Support reply could not be saved."},500);
   return reply({ticket});
  }

  if(action==="list_verification_requests"){
   const {data,error}=await db.from("verification_requests").select("id,verification_type,legal_name,country_code,summary,status,applicant_note,reviewer_note,submitted_at,updated_at").eq("workspace_key","spark-ai").eq("owner_uid",uid).order("updated_at",{ascending:false}).limit(30);
   if(error)throw error;return reply({requests:data??[]});
  }
  if(action==="get_verification_request"){
   const requestId=typeof body.requestId==="string"?body.requestId:"";if(!/^[0-9a-f-]{36}$/i.test(requestId))return reply({error:"Invalid verification request."},400);
   const {data:request,error:re}=await db.from("verification_requests").select("id,verification_type,legal_name,country_code,summary,status,applicant_note,reviewer_note,submitted_at,updated_at").eq("id",requestId).eq("workspace_key","spark-ai").eq("owner_uid",uid).maybeSingle();
   if(re)throw re;if(!request)return reply({error:"Verification request not found."},404);
   const [{data:evidence,error:ee},{data:events,error:ve}]=await Promise.all([
    db.from("verification_evidence").select("id,evidence_type,original_filename,content_type,byte_size,created_at").eq("request_id",requestId).eq("owner_uid",uid).order("created_at",{ascending:true}),
    db.from("verification_events").select("event_type,from_status,to_status,metadata,created_at").eq("request_id",requestId).eq("workspace_key","spark-ai").order("created_at",{ascending:true}).limit(100)
   ]);
   if(ee)throw ee;if(ve)throw ve;return reply({request,evidence:evidence??[],events:events??[]});
  }
  if(action==="create_verification_request"){
   const verificationType=typeof body.verificationType==="string"?body.verificationType:"",legalName=typeof body.legalName==="string"?body.legalName.trim():"",countryCode=typeof body.countryCode==="string"?body.countryCode.toUpperCase():"KE",summary=typeof body.summary==="string"?body.summary.trim():"";
   if(!["identity","professional","institutional"].includes(verificationType)||legalName.length<2||legalName.length>160||!/^[A-Z]{2}$/.test(countryCode)||summary.length<10||summary.length>2000)return reply({error:"Provide a valid category, legal name, two-letter country code, and verification details."},400);
   const {data:membership,error:me}=await db.from("workspace_members").select("role,status").eq("workspace_key","spark-ai").eq("member_uid",uid).maybeSingle();if(me)throw me;
   if(!membership||membership.status!=="active"||!["member"].includes(membership.role))return reply({error:"An active standard or premium member account is required to submit verification."},403);
   const {count:recentRequests,error:rateError}=await db.from("verification_requests").select("id",{count:"exact",head:true}).eq("workspace_key","spark-ai").eq("owner_uid",uid).gte("created_at",new Date(Date.now()-24*60*60*1000).toISOString());if(rateError)throw rateError;if((recentRequests??0)>=3)return reply({error:"You can submit up to three verification requests in a 24-hour period."},429);
   const {data:existing,error:xe}=await db.from("verification_requests").select("id").eq("workspace_key","spark-ai").eq("owner_uid",uid).eq("verification_type",verificationType).in("status",["submitted","in_review","needs_information"]).maybeSingle();if(xe)throw xe;if(existing)return reply({error:"You already have an active request in this category."},409);
   const {data:request,error}=await db.from("verification_requests").insert({workspace_key:"spark-ai",owner_uid:uid,verification_type:verificationType,legal_name:legalName,country_code:countryCode,summary}).select("id,verification_type,legal_name,country_code,summary,status,applicant_note,reviewer_note,submitted_at,updated_at").single();if(error)throw error;
   const {error:ae}=await db.from("verification_events").insert({workspace_key:"spark-ai",request_id:request.id,actor_uid:uid,actor_role:"member",event_type:"submitted",to_status:"submitted",metadata:{verification_type:verificationType}});if(ae)throw ae;
   return reply({request},201);
  }
  if(action==="withdraw_verification_request"){
   const requestId=typeof body.requestId==="string"?body.requestId:"";if(!/^[0-9a-f-]{36}$/i.test(requestId))return reply({error:"Invalid verification request."},400);
   const {data:request,error:re}=await db.from("verification_requests").select("id,status").eq("id",requestId).eq("workspace_key","spark-ai").eq("owner_uid",uid).maybeSingle();if(re)throw re;if(!request)return reply({error:"Verification request not found."},404);
   if(!["submitted","in_review","needs_information"].includes(request.status))return reply({error:"This request can no longer be withdrawn."},409);
   const now=new Date().toISOString();const {data:updated,error}=await db.from("verification_requests").update({status:"withdrawn",retention_expires_at:new Date(Date.now()+90*24*60*60*1000).toISOString(),updated_at:now}).eq("id",requestId).eq("owner_uid",uid).select("id,status,updated_at").single();if(error)throw error;
   const {error:ae}=await db.from("verification_events").insert({workspace_key:"spark-ai",request_id:requestId,actor_uid:uid,actor_role:"member",event_type:"withdrawn",from_status:request.status,to_status:"withdrawn",metadata:{}});if(ae)throw ae;return reply({request:updated});
  }
  if(action==="resubmit_verification_request"){
   const requestId=typeof body.requestId==="string"?body.requestId:"",applicantNote=typeof body.applicantNote==="string"?body.applicantNote.trim():"";
   if(!/^[0-9a-f-]{36}$/i.test(requestId)||applicantNote.length<1||applicantNote.length>2000)return reply({error:"Provide the requested information (up to 2,000 characters)."},400);
   const {data:request,error:re}=await db.from("verification_requests").select("id,status").eq("id",requestId).eq("workspace_key","spark-ai").eq("owner_uid",uid).maybeSingle();if(re)throw re;if(!request)return reply({error:"Verification request not found."},404);if(request.status!=="needs_information")return reply({error:"Additional information is not currently requested."},409);
   const now=new Date().toISOString();const {data:updated,error}=await db.from("verification_requests").update({status:"submitted",applicant_note:applicantNote,updated_at:now}).eq("id",requestId).eq("owner_uid",uid).select("id,verification_type,legal_name,country_code,summary,status,applicant_note,reviewer_note,submitted_at,updated_at").single();if(error)throw error;
   const {error:ae}=await db.from("verification_events").insert({workspace_key:"spark-ai",request_id:requestId,actor_uid:uid,actor_role:"member",event_type:"resubmitted",from_status:"needs_information",to_status:"submitted",metadata:{}});if(ae)throw ae;return reply({request:updated});
  }
  if(action==="create_verification_upload"){
   const requestId=typeof body.requestId==="string"?body.requestId:"",evidenceType=typeof body.evidenceType==="string"?body.evidenceType:"",filename=typeof body.filename==="string"?body.filename.trim().slice(0,180):"",contentType=typeof body.contentType==="string"?body.contentType:"",byteSize=Number(body.byteSize);
   if(!/^[0-9a-f-]{36}$/i.test(requestId)||!filename||filename.includes("/")||filename.includes(String.fromCharCode(92))||/[\u0000-\u001f]/.test(filename)||!["application/pdf","image/jpeg","image/png"].includes(contentType)||!Number.isInteger(byteSize)||byteSize<1||byteSize>15728640)return reply({error:"Choose a valid PDF, JPEG or PNG file up to 15 MB."},400);
   const {data:request,error:re}=await db.from("verification_requests").select("id,verification_type,status").eq("id",requestId).eq("workspace_key","spark-ai").eq("owner_uid",uid).maybeSingle();if(re)throw re;if(!request)return reply({error:"Verification request not found."},404);
   if(!["submitted","in_review","needs_information"].includes(request.status))return reply({error:"Evidence cannot be added to this request."},409);
   const allowed:Record<string,string[]>={identity:["government_id_front","government_id_back","selfie"],professional:["professional_certificate","professional_license","other"],institutional:["institution_registration","institution_letter","other"]};
   if(!allowed[request.verification_type]?.includes(evidenceType))return reply({error:"This evidence type does not match the selected verification category."},400);
   const {count,error:ce}=await db.from("verification_evidence").select("id",{count:"exact",head:true}).eq("request_id",requestId).eq("owner_uid",uid);if(ce)throw ce;if((count??0)>=8)return reply({error:"A request can contain no more than eight evidence files."},409);
   const {count:recentUploads,error:uploadRateError}=await db.from("verification_upload_intents").select("id",{count:"exact",head:true}).eq("workspace_key","spark-ai").eq("owner_uid",uid).gte("created_at",new Date(Date.now()-60*60*1000).toISOString());if(uploadRateError)throw uploadRateError;if((recentUploads??0)>=5)return reply({error:"You can request up to five evidence upload links per hour."},429);
   const ext=contentType==="application/pdf"?"pdf":contentType==="image/jpeg"?"jpg":"png",path=uid+"/"+requestId+"/"+crypto.randomUUID()+"."+ext;
   const {data:signed,error}=await db.storage.from("spark-ai-verification-evidence").createSignedUploadUrl(path,{upsert:false});if(error)throw error;
   const {error:intentError}=await db.from("verification_upload_intents").insert({workspace_key:"spark-ai",request_id:requestId,owner_uid:uid,object_path:path,evidence_type:evidenceType,original_filename:filename,content_type:contentType,declared_byte_size:byteSize,status:"issued"});if(intentError){await db.storage.from("spark-ai-verification-evidence").remove([path]);throw intentError;}
   return reply({path,token:signed.token});
  }
  if(action==="confirm_verification_upload"){
   const requestId=typeof body.requestId==="string"?body.requestId:"",path=typeof body.path==="string"?body.path:"";
   if(!/^[0-9a-f-]{36}$/i.test(requestId)||!path.startsWith(uid+"/"+requestId+"/")||path.length>512)return reply({error:"Invalid evidence upload reference."},400);
   const {data:request,error:re}=await db.from("verification_requests").select("id,verification_type,status").eq("id",requestId).eq("workspace_key","spark-ai").eq("owner_uid",uid).maybeSingle();if(re)throw re;if(!request)return reply({error:"Verification request not found."},404);
   if(!["submitted","in_review","needs_information"].includes(request.status))return reply({error:"Evidence cannot be attached to this request."},409);
   const {data:intent,error:intentError}=await db.from("verification_upload_intents").select("id,evidence_type,original_filename,content_type,declared_byte_size,status,created_at").eq("workspace_key","spark-ai").eq("request_id",requestId).eq("owner_uid",uid).eq("object_path",path).maybeSingle();if(intentError)throw intentError;if(!intent||intent.status!=="issued"||new Date(intent.created_at).getTime()<Date.now()-24*60*60*1000)return reply({error:"The evidence upload authorization is missing, expired, or already used."},409);
   const {data:file,error:fe}=await db.storage.from("spark-ai-verification-evidence").download(path);if(fe)throw fe;
   const bytes=new Uint8Array(await file.arrayBuffer());if(bytes.length<1||bytes.length>15728640||bytes.length!==Number(intent.declared_byte_size)){await db.storage.from("spark-ai-verification-evidence").remove([path]);await db.from("verification_upload_intents").update({status:"rejected"}).eq("id",intent.id);return reply({error:"Uploaded evidence size does not match the authorized file size."},400);}
   const starts=(signature:number[])=>signature.every((value,index)=>bytes[index]===value);
   let contentType="",ext="";
   if(starts([0x25,0x50,0x44,0x46])){contentType="application/pdf";ext=".pdf"}
   else if(starts([0xff,0xd8,0xff])){contentType="image/jpeg";ext=".jpg"}
   else if(starts([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])){contentType="image/png";ext=".png"}
   else{await db.storage.from("spark-ai-verification-evidence").remove([path]);await db.from("verification_upload_intents").update({status:"rejected"}).eq("id",intent.id);return reply({error:"The uploaded file content does not match an accepted PDF, JPEG or PNG format."},400)}
   if(contentType!==intent.content_type||!path.toLowerCase().endsWith(ext)){await db.storage.from("spark-ai-verification-evidence").remove([path]);await db.from("verification_upload_intents").update({status:"rejected"}).eq("id",intent.id);return reply({error:"The uploaded file content does not match the authorized file format."},400)}
   const {data:existing,error:ee}=await db.from("verification_evidence").select("id").eq("object_path",path).maybeSingle();if(ee)throw ee;if(existing)return reply({error:"This evidence file has already been registered."},409);
   const {count,error:ce}=await db.from("verification_evidence").select("id",{count:"exact",head:true}).eq("request_id",requestId).eq("owner_uid",uid);if(ce)throw ce;if((count??0)>=8)return reply({error:"A request can contain no more than eight evidence files."},409);
   const evidenceType=intent.evidence_type;
   const allowed:Record<string,string[]>={identity:["government_id_front","government_id_back","selfie"],professional:["professional_certificate","professional_license","other"],institutional:["institution_registration","institution_letter","other"]};
   if(!allowed[request.verification_type]?.includes(evidenceType)){await db.storage.from("spark-ai-verification-evidence").remove([path]);return reply({error:"Evidence type does not match the request."},400)}
   const {data:evidence,error}=await db.from("verification_evidence").insert({workspace_key:"spark-ai",request_id:requestId,owner_uid:uid,evidence_type:evidenceType,object_path:path,original_filename:intent.original_filename,content_type:contentType,byte_size:bytes.length}).select("id,evidence_type,original_filename,content_type,byte_size,created_at").single();if(error)throw error;
   const {error:iu}=await db.from("verification_upload_intents").update({status:"confirmed",confirmed_at:new Date().toISOString()}).eq("id",intent.id).eq("status","issued");if(iu)throw iu;
   const {error:ae}=await db.from("verification_events").insert({workspace_key:"spark-ai",request_id:requestId,actor_uid:uid,actor_role:"member",event_type:"evidence_added",metadata:{evidence_id:evidence.id,content_type:contentType,byte_size:bytes.length}});if(ae)throw ae;return reply({evidence},201);
  }

  return reply({error:"Unknown data operation."},400);
 }catch(error){console.error("Spark AI data operation failed",error instanceof Error?error.message:"unknown");return reply({error:"Spark AI data operation failed."},500)}
});