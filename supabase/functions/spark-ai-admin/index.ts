import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {createClient} from "npm:@supabase/supabase-js@2.57.4";
import {createRemoteJWKSet,jwtVerify} from "npm:jose@6.1.0";
const PROJECT="spark-stack-academy-ssa",issuer="https://securetoken.google.com/"+PROJECT;
const jwks=createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,"Cache-Control":"no-store"}});
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});if(req.method!=="POST")return reply({error:"Method not allowed."},405);
 const match=/^Bearer ([A-Za-z0-9._~-]+)$/.exec(req.headers.get("authorization")??"");if(!match)return reply({error:"Sign in to continue."},401);
 let claims:Record<string,unknown>;try{const v=await jwtVerify(match[1],jwks,{issuer,audience:PROJECT,algorithms:["RS256"],clockTolerance:5});claims=v.payload as Record<string,unknown>}catch{return reply({error:"Your session has expired. Sign in again."},401)}
 const uid=typeof claims.sub==="string"?claims.sub:"",email=typeof claims.email==="string"?claims.email.trim().toLowerCase():"",verified=claims.email_verified===true,displayName=typeof claims.name==="string"?claims.name.trim().slice(0,120):"";
 if(!uid)return reply({error:"Invalid account identity."},401);
 let secret:string|null=null;try{const keys=JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")??"{}");secret=typeof keys.default==="string"?keys.default:null}catch{}secret=secret??Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??null;
 const url=Deno.env.get("SUPABASE_URL");if(!url||!secret)return reply({error:"Administration service is not configured."},503);
 const opts:Record<string,unknown>={db:{schema:"spark_ai"},auth:{autoRefreshToken:false,persistSession:false}};if(secret.startsWith("sb_secret_"))opts.global={headers:{Authorization:""}};
 const db=createClient(url,secret,opts as Parameters<typeof createClient>[2]);
 let body:Record<string,unknown>;try{const raw=await req.text();if(raw.length>110000)return reply({error:"Request too large."},413);body=JSON.parse(raw);if(!body||typeof body!=="object"||Array.isArray(body))return reply({error:"Invalid request."},400)}catch{return reply({error:"Invalid JSON request."},400)}
 const action=typeof body.action==="string"?body.action:"";
 const freshAuthActions=["save_shared_knowledge_resource","set_shared_knowledge_resource_status","reply_support_ticket","set_support_ticket_status","review_verification_request","create_verification_download","clear_verification_evidence","update_moderation_report","add_moderation_internal_note","create_invitation","revoke_invitation","revoke_own_invitation","set_member_status","change_member_role","remove_member","list_audit","set_platform_controls","request_ownership_transfer","respond_ownership_transfer"];
 const authTime=typeof claims.auth_time==="number"?claims.auth_time:0;
 if(freshAuthActions.includes(action)&&(!authTime||Date.now()/1000-authTime>1800))return reply({error:"Confirm your identity again through the private access page before this privileged operation."},401);
 try{
  const {data:m,error:me}=await db.from("workspace_members").select("member_uid,email,display_name,role,status").eq("workspace_key","spark-ai").eq("member_uid",uid).maybeSingle();if(me)throw me;
  const active=m?.status==="active",founder=active&&m.role==="founder",admin=active&&m.role==="admin";
  if(action==="list_my_invitations"){
   if(!verified||!email)return reply({error:"Verify your email before checking invitations."},403);
   const {data,error}=await db.from("workspace_invitations").select("id,email,role,expires_at,created_at").eq("workspace_key","spark-ai").eq("status","pending").gt("expires_at",new Date().toISOString()).ilike("email",email).order("created_at",{ascending:false}).limit(10);if(error)throw error;
   return reply({member:active?{email:m.email,role:m.role,status:m.status}:null,invitations:data??[]});
  }
  if(action==="accept_invitation"){
   if(!verified||!email)return reply({error:"A verified email is required to accept an invitation."},403);
   const id=typeof body.invitationId==="string"?body.invitationId:"";if(!/^[0-9a-f-]{36}$/i.test(id))return reply({error:"Invalid invitation."},400);
   const {data,error}=await db.rpc("accept_workspace_invitation",{p_invitation_id:id,p_member_uid:uid,p_email:email,p_display_name:displayName});if(error)throw error;
   if(!data?.accepted)return reply({error:data?.reason==="already_a_member"?"This account already has workspace membership.":"Invitation is unavailable, expired or no longer pending."},409);
   return reply({accepted:true,member:data.member});
  }
  if(!active||(!founder&&!admin))return reply({error:"Workspace administration access is required."},403);

  if(action==="list_shared_knowledge_resources"){
   if(!admin)return reply({error:"Only an active Administrator may manage shared knowledge resources."},403);
   const status=typeof body.status==="string"?body.status:"";
   if(status&& !["draft","published","archived"].includes(status))return reply({error:"Invalid resource status filter."},400);
   let query=db.from("shared_knowledge_resources").select("id,title,summary,category,tags,status,created_by,updated_by,published_by,published_at,created_at,updated_at").eq("workspace_key","spark-ai").order("updated_at",{ascending:false}).limit(200);
   if(status)query=query.eq("status",status);
   const {data,error}=await query;if(error)throw error;
   return reply({resources:data??[]});
  }
  if(action==="get_shared_knowledge_resource"){
   if(!admin)return reply({error:"Only an active Administrator may manage shared knowledge resources."},403);
   const id=typeof body.resourceId==="string"?body.resourceId:"";
   if(!/^[0-9a-f-]{36}$/i.test(id))return reply({error:"Invalid resource reference."},400);
   const {data,error}=await db.from("shared_knowledge_resources").select("id,title,summary,category,tags,status,content_markdown,created_by,updated_by,published_by,published_at,created_at,updated_at").eq("workspace_key","spark-ai").eq("id",id).maybeSingle();
   if(error)throw error;if(!data)return reply({error:"Shared resource not found."},404);
   return reply({resource:data});
  }
  if(action==="save_shared_knowledge_resource"){
   if(!admin)return reply({error:"Only an active Administrator may manage shared knowledge resources."},403);
   const id=typeof body.resourceId==="string"?body.resourceId:"";
   const title=typeof body.title==="string"?body.title.trim():"";
   const summary=typeof body.summary==="string"?body.summary.trim():"";
   const category=typeof body.category==="string"?body.category:"";
   const content=typeof body.contentMarkdown==="string"?body.contentMarkdown.trim():"";
   const tags=Array.isArray(body.tags)?body.tags.filter((x):x is string=>typeof x==="string").map(x=>x.trim().toLowerCase()).filter(Boolean).slice(0,12):[];
   const categories=["getting_started","account_and_security","models_and_usage","workspace_features","policies_and_safety","troubleshooting","announcements","other"];
   if((id&&!/^[0-9a-f-]{36}$/i.test(id))||title.length<3||title.length>180||summary.length>500||!categories.includes(category)||content.length<1||content.length>100000||tags.some(x=>x.length>32))return reply({error:"Check the title, summary, category, tags and content limits."},400);
   const {data:rows,error}=await db.rpc("save_shared_knowledge_resource",{p_actor_uid:uid,p_resource_id:id||null,p_title:title,p_summary:summary,p_category:category,p_content_markdown:content,p_tags:tags});
   if(error){if(error.message?.includes("shared_knowledge_resource_not_found"))return reply({error:"Shared resource not found."},404);if(error.message?.includes("invalid_shared_knowledge_resource"))return reply({error:"Check the title, summary, category, tags and content limits."},400);throw error;}
   const resource=Array.isArray(rows)?rows[0]:rows;
   if(!resource)return reply({error:"Shared resource could not be saved."},500);
   return reply({resource},id?200:201);
  }
  if(action==="set_shared_knowledge_resource_status"){
   if(!admin)return reply({error:"Only an active Administrator may manage shared knowledge resources."},403);
   const id=typeof body.resourceId==="string"?body.resourceId:"",status=typeof body.status==="string"?body.status:"";
   if(!/^[0-9a-f-]{36}$/i.test(id)||!["draft","published","archived"].includes(status))return reply({error:"Choose a valid resource and status."},400);
   const {data:rows,error}=await db.rpc("set_shared_knowledge_resource_status",{p_actor_uid:uid,p_resource_id:id,p_status:status});
   if(error){if(error.message?.includes("shared_knowledge_resource_not_found"))return reply({error:"Shared resource not found."},404);if(error.message?.includes("invalid_shared_knowledge_status"))return reply({error:"Choose a valid resource and status."},400);throw error;}
   const resource=Array.isArray(rows)?rows[0]:rows;
   if(!resource)return reply({error:"Shared resource status could not be updated."},500);
   return reply({resource});
  }
  if(action==="list_moderation_reports"){
   if(!admin)return reply({error:"Administrator moderation access is required."},403);
   const status=typeof body.status==="string"?body.status:"";
   if(status&&!["submitted","in_review","escalated_to_founder","resolved","dismissed"].includes(status))return reply({error:"Invalid moderation status filter."},400);
   let query=db.from("moderation_reports").select("id,reporter_uid,category,source_type,source_label,description,status,created_at,updated_at").eq("workspace_key","spark-ai").order("created_at",{ascending:true}).limit(100);
   if(status)query=query.eq("status",status);
   const {data:reports,error}=await query;if(error)throw error;
   const uids=[...new Set((reports??[]).map(x=>x.reporter_uid))];let members:unknown[]=[];
   if(uids.length){const {data,error:me}=await db.from("workspace_members").select("member_uid,email,display_name,role,status").eq("workspace_key","spark-ai").in("member_uid",uids);if(me)throw me;members=data??[];}
   return reply({reports:(reports??[]).map(x=>({...x,member:(members as Array<{member_uid:string}>).find(m=>m.member_uid===x.reporter_uid)??null}))});
  }
  if(action==="get_moderation_report"){
   if(!admin)return reply({error:"Administrator moderation access is required."},403);
   const reportId=typeof body.reportId==="string"?body.reportId:"";if(!/^[0-9a-f-]{36}$/i.test(reportId))return reply({error:"Invalid report."},400);
   const {data:report,error:re}=await db.from("moderation_reports").select("id,reporter_uid,category,source_type,source_label,reported_excerpt,description,status,created_at,updated_at").eq("workspace_key","spark-ai").eq("id",reportId).maybeSingle();
   if(re)throw re;if(!report)return reply({error:"Report not found."},404);
   const [{data:member,error:me},{data:events,error:ee}]=await Promise.all([
    db.from("workspace_members").select("member_uid,email,display_name,role,status").eq("workspace_key","spark-ai").eq("member_uid",report.reporter_uid).maybeSingle(),
    db.from("moderation_report_events").select("id,actor_role,event_type,from_status,to_status,note,created_at").eq("workspace_key","spark-ai").eq("report_id",reportId).order("created_at",{ascending:true}).limit(100)
   ]);
   if(me)throw me;if(ee)throw ee;return reply({report,member,events:events??[]});
  }
  if(action==="update_moderation_report"||action==="add_moderation_internal_note"){
   if(!admin)return reply({error:"Administrator moderation access is required."},403);
   const reportId=typeof body.reportId==="string"?body.reportId:"",note=typeof body.note==="string"?body.note.trim():"";
   if(!/^[0-9a-f-]{36}$/i.test(reportId)||note.length>2000)return reply({error:"Provide a valid report and note."},400);
   const {data:report,error:re}=await db.from("moderation_reports").select("id,reporter_uid,status,retention_expires_at").eq("workspace_key","spark-ai").eq("id",reportId).maybeSingle();
   if(re)throw re;if(!report)return reply({error:"Report not found."},404);
   if(action==="add_moderation_internal_note"){
    if(note.length<1)return reply({error:"An internal note is required."},400);
    const {error}=await db.from("moderation_report_events").insert({workspace_key:"spark-ai",report_id:reportId,actor_uid:uid,actor_role:"admin",event_type:"internal_note",note});
    if(error)throw error;return reply({saved:true});
   }
   const status=typeof body.status==="string"?body.status:"";
   if(!["in_review","escalated_to_founder","resolved","dismissed"].includes(status))return reply({error:"Choose a valid moderation action."},400);
   if(note.length<5)return reply({error:"Add a short internal rationale (at least five characters)."},400);
   if(["resolved","dismissed"].includes(report.status))return reply({error:"This report is already closed."},409);
   const {data:updated,error:ue}=await db.rpc("update_moderation_report_status",{p_actor_uid:uid,p_report_id:reportId,p_status:status,p_note:note});
   if(ue){if(ue.message?.includes("moderation_report_closed"))return reply({error:"This report is already closed."},409);if(ue.message?.includes("moderation_report_not_found"))return reply({error:"Report not found."},404);if(ue.message?.includes("invalid_moderation_transition"))return reply({error:"Choose a valid moderation action and rationale."},400);throw ue;}
   const result=Array.isArray(updated)?updated[0]:updated;
   return reply({report:result});
  }
  if(action==="list_support_tickets"){
   const status=typeof body.status==="string"?body.status:"";
   if(status&&!["open","in_progress","waiting_on_user","resolved","closed"].includes(status))return reply({error:"Invalid ticket status filter."},400);
   let query=db.from("support_tickets").select("id,owner_uid,subject,category,status,created_at,updated_at,last_message_at").eq("workspace_key","spark-ai").order("updated_at",{ascending:false}).limit(100);
   if(status)query=query.eq("status",status);
   const {data:tickets,error}=await query;if(error)throw error;
   const uids=[...new Set((tickets??[]).map(x=>x.owner_uid))];let members:unknown[]=[];
   if(uids.length){const {data,error:me}=await db.from("workspace_members").select("member_uid,email,display_name,role,status").eq("workspace_key","spark-ai").in("member_uid",uids);if(me)throw me;members=data??[];}
   return reply({tickets:(tickets??[]).map(t=>({...t,member:(members as Array<{member_uid:string}>).find(m=>m.member_uid===t.owner_uid)??null}))});
  }
  if(action==="get_support_ticket"){
   const ticketId=typeof body.ticketId==="string"?body.ticketId:"";if(!/^[0-9a-f-]{36}$/i.test(ticketId))return reply({error:"Invalid support ticket."},400);
   const {data:ticket,error:te}=await db.from("support_tickets").select("id,owner_uid,subject,category,status,created_at,updated_at,last_message_at").eq("id",ticketId).eq("workspace_key","spark-ai").maybeSingle();
   if(te)throw te;if(!ticket)return reply({error:"Support ticket not found."},404);
   const [{data:member,error:me},{data:messages,error:msgError}]=await Promise.all([
    db.from("workspace_members").select("member_uid,email,display_name,role,status").eq("workspace_key","spark-ai").eq("member_uid",ticket.owner_uid).maybeSingle(),
    db.from("support_ticket_messages").select("id,author_uid,author_role,body,is_internal,created_at").eq("ticket_id",ticketId).eq("owner_uid",ticket.owner_uid).order("created_at",{ascending:true}).limit(150)
   ]);
   if(me)throw me;if(msgError)throw msgError;return reply({ticket,member,messages:messages??[]});
  }
  if(action==="reply_support_ticket"){
   const ticketId=typeof body.ticketId==="string"?body.ticketId:"",message=typeof body.message==="string"?body.message.trim():"",internal=body.internal===true;
   if(!/^[0-9a-f-]{36}$/i.test(ticketId)||message.length<1||message.length>10000)return reply({error:"Provide a valid ticket and message (up to 10,000 characters)."},400);
   const {data:ticket,error:te}=await db.from("support_tickets").select("id,owner_uid,status").eq("id",ticketId).eq("workspace_key","spark-ai").maybeSingle();
   if(te)throw te;if(!ticket)return reply({error:"Support ticket not found."},404);if(ticket.status==="closed"&&!internal)return reply({error:"Reopen the ticket before sending a public reply."},409);
   const {error:me}=await db.from("support_ticket_messages").insert({ticket_id:ticketId,owner_uid:ticket.owner_uid,author_uid:uid,author_role:founder?"founder":"admin",body:message,is_internal:internal});
   if(me)throw me;
   if(!internal){const {error:ue}=await db.from("support_tickets").update({status:"waiting_on_user",updated_at:new Date().toISOString(),last_message_at:new Date().toISOString()}).eq("id",ticketId).eq("workspace_key","spark-ai");if(ue)throw ue;}
   const {error:ae}=await db.from("workspace_audit_log").insert({workspace_key:"spark-ai",actor_uid:uid,target_uid:ticket.owner_uid,action:internal?"support_ticket_internal_note_added":"support_ticket_replied",metadata:{ticket_id:ticketId}});
   if(ae)throw ae;return reply({sent:true,internal});
  }
  if(action==="set_support_ticket_status"){
   const ticketId=typeof body.ticketId==="string"?body.ticketId:"",status=typeof body.status==="string"?body.status:"";
   if(!/^[0-9a-f-]{36}$/i.test(ticketId)||!["open","in_progress","waiting_on_user","resolved","closed"].includes(status))return reply({error:"Provide a valid ticket and status."},400);
   const {data:updated,error}=await db.from("support_tickets").update({status,updated_at:new Date().toISOString()}).eq("id",ticketId).eq("workspace_key","spark-ai").select("id,status,updated_at").maybeSingle();
   if(error)throw error;if(!updated)return reply({error:"Support ticket not found."},404);
   const {error:ae}=await db.from("workspace_audit_log").insert({workspace_key:"spark-ai",actor_uid:uid,action:"support_ticket_status_changed",metadata:{ticket_id:ticketId,status}});
   if(ae)throw ae;return reply({ticket:updated});
  }

  if(action==="list_verification_requests"){
   if(!admin)return reply({error:"Administrator verification-review access is required."},403);
   const status=typeof body.status==="string"?body.status:"";
   if(status&&!["submitted","in_review","needs_information","approved","rejected","withdrawn"].includes(status))return reply({error:"Invalid verification status filter."},400);
   let query=db.from("verification_requests").select("id,owner_uid,verification_type,legal_name,country_code,summary,status,submitted_at,updated_at,reviewer_uid,reviewed_at").eq("workspace_key","spark-ai").order("submitted_at",{ascending:false}).limit(100);
   if(status)query=query.eq("status",status);
   const {data:requests,error}=await query;if(error)throw error;
   const uids=[...new Set((requests??[]).map(x=>x.owner_uid))];let members:unknown[]=[];
   if(uids.length){const {data,error:me}=await db.from("workspace_members").select("member_uid,email,display_name,role,status").eq("workspace_key","spark-ai").in("member_uid",uids);if(me)throw me;members=data??[];}
   return reply({requests:(requests??[]).map(x=>({...x,member:(members as Array<{member_uid:string}>).find(m=>m.member_uid===x.owner_uid)??null}))});
  }
  if(action==="get_verification_request"){
   if(!admin)return reply({error:"Administrator verification-review access is required."},403);
   const requestId=typeof body.requestId==="string"?body.requestId:"";if(!/^[0-9a-f-]{36}$/i.test(requestId))return reply({error:"Invalid verification request."},400);
   const {data:request,error:re}=await db.from("verification_requests").select("id,owner_uid,verification_type,legal_name,country_code,summary,status,applicant_note,reviewer_note,submitted_at,updated_at,reviewer_uid,reviewed_at").eq("id",requestId).eq("workspace_key","spark-ai").maybeSingle();
   if(re)throw re;if(!request)return reply({error:"Verification request not found."},404);
   const [{data:member,error:me},{data:evidence,error:ee},{data:events,error:ve}]=await Promise.all([
    db.from("workspace_members").select("member_uid,email,display_name,role,status").eq("workspace_key","spark-ai").eq("member_uid",request.owner_uid).maybeSingle(),
    db.from("verification_evidence").select("id,evidence_type,original_filename,content_type,byte_size,scan_status,scanned_at,created_at").eq("request_id",requestId).eq("owner_uid",request.owner_uid).order("created_at",{ascending:true}),
    db.from("verification_events").select("event_type,actor_role,from_status,to_status,metadata,created_at").eq("request_id",requestId).eq("workspace_key","spark-ai").order("created_at",{ascending:true}).limit(100)
   ]);
   if(me)throw me;if(ee)throw ee;if(ve)throw ve;return reply({request,member,evidence:evidence??[],events:events??[]});
  }
  if(action==="clear_verification_evidence"){
   if(!admin)return reply({error:"Only an active Administrator may clear verification evidence."},403);
   const requestId=typeof body.requestId==="string"?body.requestId:"",evidenceId=typeof body.evidenceId==="string"?body.evidenceId:"";
   if(!/^[0-9a-f-]{36}$/i.test(requestId)||!/^[0-9a-f-]{36}$/i.test(evidenceId)||body.attested!==true)return reply({error:"Confirm the manual scan attestation for this evidence file."},400);
   const {data:evidence,error:ee}=await db.from("verification_evidence").select("id,owner_uid,scan_status").eq("id",evidenceId).eq("request_id",requestId).eq("workspace_key","spark-ai").maybeSingle();
   if(ee)throw ee;if(!evidence)return reply({error:"Verification evidence not found."},404);
   if(evidence.scan_status==="rejected")return reply({error:"This evidence file was rejected and cannot be cleared."},409);
   if(evidence.scan_status==="cleared")return reply({cleared:true,alreadyCleared:true});
   const now=new Date().toISOString();
   const {data:updated,error}=await db.from("verification_evidence").update({scan_status:"cleared",scanned_by:uid,scanned_at:now,scan_method:"manual_external"}).eq("id",evidenceId).eq("request_id",requestId).eq("scan_status","quarantined").select("id,scan_status,scanned_at").single();
   if(error)throw error;
   const {error:logError}=await db.from("workspace_audit_log").insert({workspace_key:"spark-ai",actor_uid:uid,target_uid:evidence.owner_uid,action:"verification_evidence_manual_scan_attested",metadata:{request_id:requestId,evidence_id:evidenceId,scan_method:"manual_external"}});
   if(logError)throw logError;
   return reply({cleared:true,evidence:updated});
  }
  if(action==="create_verification_download"){
   if(!admin)return reply({error:"Administrator verification-review access is required."},403);
   const requestId=typeof body.requestId==="string"?body.requestId:"",evidenceId=typeof body.evidenceId==="string"?body.evidenceId:"";
   if(!/^[0-9a-f-]{36}$/i.test(requestId)||!/^[0-9a-f-]{36}$/i.test(evidenceId))return reply({error:"Invalid evidence reference."},400);
   const {data:evidence,error:ee}=await db.from("verification_evidence").select("id,object_path,owner_uid,original_filename,scan_status").eq("id",evidenceId).eq("request_id",requestId).eq("workspace_key","spark-ai").maybeSingle();if(ee)throw ee;if(!evidence)return reply({error:"Verification evidence not found."},404);if(evidence.scan_status==="rejected")return reply({error:"This evidence file was rejected and is unavailable."},409);
   const {data:signed,error}=await db.storage.from("spark-ai-verification-evidence").createSignedUrl(evidence.object_path,60,{download:evidence.original_filename});if(error)throw error;
   return reply({url:signed.signedUrl,expiresInSeconds:60});
  }
  if(action==="review_verification_request"){
   if(!admin)return reply({error:"Only an active Administrator may review verification requests."},403);
   const requestId=typeof body.requestId==="string"?body.requestId:"",status=typeof body.status==="string"?body.status:"",reviewerNote=typeof body.reviewerNote==="string"?body.reviewerNote.trim():"";
   if(!/^[0-9a-f-]{36}$/i.test(requestId)||!["in_review","needs_information","approved","rejected"].includes(status))return reply({error:"Choose a valid review action."},400);
   if(status!=="in_review"&&(reviewerNote.length<5||reviewerNote.length>2000))return reply({error:"Add a clear reviewer message (5–2,000 characters)."},400);
   const {data:request,error:re}=await db.from("verification_requests").select("id,owner_uid,status,verification_type").eq("id",requestId).eq("workspace_key","spark-ai").maybeSingle();if(re)throw re;if(!request)return reply({error:"Verification request not found."},404);
   const allowed:Record<string,string[]>={submitted:["in_review","needs_information","approved","rejected"],in_review:["needs_information","approved","rejected"]};
   if(!allowed[request.status]?.includes(status))return reply({error:"This verification request cannot transition from its current status."},409);
   if(status==="approved"){
    const {data:evidence,error:ee}=await db.from("verification_evidence").select("evidence_type,scan_status").eq("request_id",requestId).eq("owner_uid",request.owner_uid);if(ee)throw ee;
    if((evidence??[]).some(x=>x.scan_status!=="cleared"))return reply({error:"Every evidence file must be downloaded, manually scanned with a trusted antivirus tool, and marked cleared before approval."},409);
    const types=new Set((evidence??[]).map(x=>x.evidence_type));
    const sufficient=request.verification_type==="identity"?types.has("government_id_front")&&types.has("selfie"):request.verification_type==="professional"?types.has("professional_certificate")||types.has("professional_license"):types.has("institution_registration")||types.has("institution_letter");
    if(!sufficient)return reply({error:"Required supporting evidence is missing for this verification category."},409);
   }
   const now=new Date().toISOString(),update:Record<string,unknown>={status,reviewer_uid:uid,reviewer_note:status==="in_review"?null:reviewerNote,updated_at:now};
   if(status==="approved"||status==="rejected")update.retention_expires_at=new Date(Date.now()+90*24*60*60*1000).toISOString();
   if(status==="approved"||status==="rejected")update.reviewed_at=now;
   const {data:updated,error}=await db.from("verification_requests").update(update).eq("id",requestId).eq("workspace_key","spark-ai").select("id,status,reviewer_note,updated_at,reviewed_at").single();if(error)throw error;
   const eventType=status==="in_review"?"review_started":status==="needs_information"?"information_requested":status;
   const {error:ae}=await db.from("verification_events").insert({workspace_key:"spark-ai",request_id:requestId,actor_uid:uid,actor_role:"admin",event_type:eventType,from_status:request.status,to_status:status,metadata:{reviewer_note_present:status!=="in_review"}});
   if(ae)throw ae;
   const {error:logError}=await db.from("workspace_audit_log").insert({workspace_key:"spark-ai",actor_uid:uid,target_uid:request.owner_uid,action:"verification_request_reviewed",metadata:{request_id:requestId,status}});
   if(logError)throw logError;return reply({request:updated});
  }

  if(action==="get_workspace"){
   const {data:members,error}=await db.from("workspace_members").select("member_uid,email,display_name,role,status,created_at,updated_at").eq("workspace_key","spark-ai").order("created_at");if(error)throw error;
   let invitations:unknown[]=[];let platformOverview:Record<string,unknown>|null=null;let platformControls:Record<string,unknown>|null=null;let ownershipRequests:unknown[]=[];let providerConnections:unknown[]=[];let adminOverview:Record<string,unknown>|null=null;
   if(founder){
    const [inviteResult,controlResult,ownershipResult,providerResult]=await Promise.all([db.from("workspace_invitations").select("id,email,role,status,expires_at,created_at").eq("workspace_key","spark-ai").eq("status","pending").order("created_at",{ascending:false}).limit(100),db.from("workspace_platform_controls").select("emergency_lockdown,chat_enabled_override,daily_request_limit,monthly_request_limit,monthly_input_token_limit,monthly_output_token_limit,updated_at").eq("workspace_key","spark-ai").maybeSingle(),db.from("ownership_transfer_requests").select("id,current_owner_uid,proposed_owner_uid,proposed_owner_email,reason,status,expires_at,created_at,accepted_at,completed_at").eq("workspace_key","spark-ai").in("status",["pending","completed","declined","expired"]).order("created_at",{ascending:false}).limit(20),db.from("workspace_provider_connections").select("provider_key,credential_env_name,enabled,last_verified_at,updated_at").eq("workspace_key","spark-ai").order("provider_key")]);if(inviteResult.error)throw inviteResult.error;if(controlResult.error)throw controlResult.error;if(ownershipResult.error)throw ownershipResult.error;if(providerResult.error)throw providerResult.error;invitations=inviteResult.data??[];ownershipRequests=ownershipResult.data??[];providerConnections=providerResult.data??[];platformControls=controlResult.data??{emergency_lockdown:false,chat_enabled_override:null,daily_request_limit:null,monthly_request_limit:null,monthly_input_token_limit:null,monthly_output_token_limit:null,updated_at:null};
    const since=new Date(Date.now()-29*86400000).toISOString().slice(0,10),today=new Date().toISOString().slice(0,10),monthStart=today.slice(0,7)+"-01";
    const [usageResult,entitlementResult,settingsResult]=await Promise.all([
     db.from("usage_daily").select("owner_uid,usage_date,request_count,input_tokens,output_tokens").gte("usage_date",since).order("usage_date",{ascending:false}).limit(5000),
     db.from("account_entitlements").select("owner_uid,plan,ai_enabled").limit(1000),
     db.from("workspace_settings").select("workspace_name,default_model,updated_at").eq("owner_uid",uid).maybeSingle()
    ]);
    if(usageResult.error)throw usageResult.error;if(entitlementResult.error)throw entitlementResult.error;if(settingsResult.error)throw settingsResult.error;
    const activeUids=new Set((members??[]).filter(x=>x.status==="active").map(x=>x.member_uid));
    const usage=(usageResult.data??[]).filter(x=>activeUids.has(x.owner_uid));
    const sum=(rows:typeof usage)=>rows.reduce((a,x)=>({requests:a.requests+Number(x.request_count||0),inputTokens:a.inputTokens+Number(x.input_tokens||0),outputTokens:a.outputTokens+Number(x.output_tokens||0)}),{requests:0,inputTokens:0,outputTokens:0});
    const entitlements=entitlementResult.data??[];
    const memberUsage=(members??[]).map(x=>({memberUid:x.member_uid,email:x.email,role:x.role,status:x.status,...sum(usage.filter(u=>u.owner_uid===x.member_uid))}));
    platformOverview={workspaceName:settingsResult.data?.workspace_name??"Spark AI Workspace",defaultModel:settingsResult.data?.default_model??null,updatedAt:settingsResult.data?.updated_at??null,today:sum(usage.filter(x=>x.usage_date===today)),month:sum(usage.filter(x=>x.usage_date>=monthStart)),last30Days:sum(usage),aiEnabledAccounts:entitlements.filter(x=>x.ai_enabled===true&&activeUids.has(x.owner_uid)).length,freeAccounts:entitlements.filter(x=>x.plan==="free"&&activeUids.has(x.owner_uid)).length,premiumAccounts:entitlements.filter(x=>x.plan==="premium"&&activeUids.has(x.owner_uid)).length,memberUsage};
   }
   if(active&&!founder){
    const [pending,ownInvites,usageRows,controlResult,entitlementResult]=await Promise.all([
     db.from("ownership_transfer_requests").select("id,proposed_owner_email,reason,status,expires_at,created_at").eq("workspace_key","spark-ai").eq("proposed_owner_uid",uid).eq("status","pending").gt("expires_at",new Date().toISOString()).order("created_at",{ascending:false}).limit(5),
     db.from("workspace_invitations").select("id,email,role,status,expires_at,created_at").eq("workspace_key","spark-ai").eq("invited_by_uid",uid).eq("status","pending").order("created_at",{ascending:false}).limit(50),
     db.from("usage_daily").select("owner_uid,usage_date,request_count,input_tokens,output_tokens").gte("usage_date",new Date(Date.now()-29*86400000).toISOString().slice(0,10)).order("usage_date",{ascending:false}).limit(5000),
     db.from("workspace_platform_controls").select("emergency_lockdown,chat_enabled_override").eq("workspace_key","spark-ai").maybeSingle(),
     db.from("account_entitlements").select("owner_uid,plan,ai_enabled,updated_at").limit(1000)
    ]);
    if(pending.error)throw pending.error;if(ownInvites.error)throw ownInvites.error;if(usageRows.error)throw usageRows.error;if(controlResult.error)throw controlResult.error;if(entitlementResult.error)throw entitlementResult.error;
    ownershipRequests=pending.data??[];invitations=ownInvites.data??[];
    const activeUids=new Set((members??[]).filter(x=>x.status==="active").map(x=>x.member_uid));
    const subscriptions=(entitlementResult.data??[]).filter(x=>activeUids.has(x.owner_uid)).map(x=>({memberUid:x.owner_uid,plan:x.plan,aiEnabled:x.ai_enabled,updatedAt:x.updated_at}));
    const usage=(usageRows.data??[]).filter(x=>activeUids.has(x.owner_uid));
    const sum=(rows:typeof usage)=>rows.reduce((a,x)=>({requests:a.requests+Number(x.request_count||0),inputTokens:a.inputTokens+Number(x.input_tokens||0),outputTokens:a.outputTokens+Number(x.output_tokens||0)}),{requests:0,inputTokens:0,outputTokens:0});
    const environmentChatEnabled=Deno.env.get("SPARK_AI_CHAT_ENABLED")==="true";
    const workspaceChatAllowed=controlResult.data?.chat_enabled_override??true;
    const aiExecution=environmentChatEnabled&&workspaceChatAllowed&&controlResult.data?.emergency_lockdown!==true?"enabled":"disabled";
    adminOverview={last30Days:sum(usage),memberUsage:(members??[]).map(x=>({memberUid:x.member_uid,email:x.email,role:x.role,status:x.status,...sum(usage.filter(u=>u.owner_uid===x.member_uid))})),subscriptions,serviceStatus:{identity:"operational",database:"operational",aiExecution,emailDelivery:"not_configured"}};
   }
   return reply({member:{email:m.email,role:m.role,status:m.status},members:members??[],invitations,platformOverview,platformControls,ownershipRequests,providerConnections,adminOverview,permissions:{invite:founder,manageMembers:founder,viewAudit:founder}});
  }
  if(action==="create_invitation"){
   if(!founder&&!admin)return reply({error:"Workspace invitation permission is required."},403);if(!verified)return reply({error:"Verify your email before inviting a member."},403);
   const target=typeof body.email==="string"?body.email.trim().toLowerCase():"",role=admin?"member":body.role==="member"?"member":"admin";
   if(target.length>320||!/^\S+@\S+\.\S+$/.test(target))return reply({error:"Enter a valid email address."},400);if(target===email)return reply({error:"You cannot invite your own Founder account."},400);
   const expired=await db.from("workspace_invitations").update({status:"expired",updated_at:new Date().toISOString()}).eq("workspace_key","spark-ai").eq("status","pending").ilike("email",target).lte("expires_at",new Date().toISOString());if(expired.error)throw expired.error;
   const ex=await db.from("workspace_members").select("member_uid").eq("workspace_key","spark-ai").ilike("email",target).maybeSingle();if(ex.error)throw ex.error;if(ex.data)return reply({error:"This email already belongs to a workspace member."},409);
   const ins=await db.from("workspace_invitations").insert({workspace_key:"spark-ai",email:target,role,status:"pending",invited_by_uid:uid}).select("id,email,role,status,expires_at,created_at").single();
   if(ins.error){if(ins.error.code==="23505")return reply({error:"A pending invitation already exists for this email."},409);throw ins.error}
   const audit=await db.from("workspace_audit_log").insert({workspace_key:"spark-ai",actor_uid:uid,action:"member_invited",metadata:{invitation_id:ins.data.id,email:target,role}});
   if(audit.error){await db.from("workspace_invitations").delete().eq("id",ins.data.id);throw audit.error}
   return reply({invitation:ins.data,delivery:"not_sent",message:"Invitation saved. No email was sent; recipient can sign in with this verified email and accept it in Administration."},201);
  }
  if(action==="revoke_own_invitation"){
   if(!admin)return reply({error:"Only an active Administrator can revoke invitations created by their account."},403);
   const id=typeof body.invitationId==="string"?body.invitationId:"";
   if(!/^[0-9a-f-]{36}$/i.test(id))return reply({error:"Invalid invitation."},400);
   const r=await db.from("workspace_invitations").update({status:"revoked",updated_at:new Date().toISOString()}).eq("id",id).eq("workspace_key","spark-ai").eq("invited_by_uid",uid).eq("status","pending").select("id,email").maybeSingle();
   if(r.error)throw r.error;
   if(!r.data)return reply({error:"Pending invitation created by your account was not found."},404);
   const audit=await db.from("workspace_audit_log").insert({workspace_key:"spark-ai",actor_uid:uid,action:"admin_invitation_revoked",metadata:{invitation_id:id,email:r.data.email}});
   if(audit.error)throw audit.error;
   return reply({revoked:true});
  }
  if(action==="revoke_invitation"){
   if(!founder)return reply({error:"Only the Founder can revoke invitations."},403);const id=typeof body.invitationId==="string"?body.invitationId:"";if(!/^[0-9a-f-]{36}$/i.test(id))return reply({error:"Invalid invitation."},400);
   const r=await db.from("workspace_invitations").update({status:"revoked",updated_at:new Date().toISOString()}).eq("id",id).eq("workspace_key","spark-ai").eq("status","pending").select("id,email").maybeSingle();if(r.error)throw r.error;if(!r.data)return reply({error:"Pending invitation not found."},404);
   const a=await db.from("workspace_audit_log").insert({workspace_key:"spark-ai",actor_uid:uid,action:"invitation_revoked",metadata:{invitation_id:id,email:r.data.email}});if(a.error)throw a.error;return reply({revoked:true});
  }
  if(action==="set_member_status"){
   if(!founder)return reply({error:"Only the Founder can change member status."},403);
   const target=typeof body.memberUid==="string"?body.memberUid:"",status=body.status==="suspended"?"suspended":body.status==="active"?"active":"";
   if(!target||target.length>128||!status)return reply({error:"A valid member and status are required."},400);
   const current=await db.from("workspace_members").select("member_uid,email,role,status").eq("workspace_key","spark-ai").eq("member_uid",target).maybeSingle();if(current.error)throw current.error;
   if(!current.data)return reply({error:"Workspace member not found."},404);
   if(current.data.role==="founder")return reply({error:"Founder ownership cannot be suspended."},403);
   if(current.data.status===status)return reply({updated:true,status});
   const updated=await db.from("workspace_members").update({status,updated_at:new Date().toISOString()}).eq("workspace_key","spark-ai").eq("member_uid",target).neq("role","founder").select("member_uid,email,status").maybeSingle();if(updated.error)throw updated.error;
   if(!updated.data)return reply({error:"Member status was not changed."},409);
   const audit=await db.from("workspace_audit_log").insert({workspace_key:"spark-ai",actor_uid:uid,target_uid:target,action:status==="suspended"?"member_suspended":"member_reactivated",metadata:{email:updated.data.email}});if(audit.error)throw audit.error;
   return reply({updated:true,status});
  }
  if(action==="change_member_role"){
   if(!founder)return reply({error:"Only the Founder can change workspace roles."},403);
   const target=typeof body.memberUid==="string"?body.memberUid:"",role=body.role==="admin"?"admin":body.role==="member"?"member":"";
   if(!target||target.length>128||!role)return reply({error:"A valid member and role are required."},400);
   const current=await db.from("workspace_members").select("member_uid,email,role").eq("workspace_key","spark-ai").eq("member_uid",target).maybeSingle();if(current.error)throw current.error;
   if(!current.data)return reply({error:"Workspace member not found."},404);
   if(current.data.role==="founder")return reply({error:"Founder ownership cannot be changed here."},403);
   const updated=await db.from("workspace_members").update({role,updated_at:new Date().toISOString()}).eq("workspace_key","spark-ai").eq("member_uid",target).neq("role","founder").select("member_uid,email,role").maybeSingle();if(updated.error)throw updated.error;
   if(!updated.data)return reply({error:"Member role was not changed."},409);
   const audit=await db.from("workspace_audit_log").insert({workspace_key:"spark-ai",actor_uid:uid,target_uid:target,action:"member_role_changed",metadata:{email:updated.data.email,role}});if(audit.error)throw audit.error;
   return reply({updated:true,role});
  }
  if(action==="remove_member"){
   if(!founder)return reply({error:"Only the Founder can remove workspace membership."},403);
   const target=typeof body.memberUid==="string"?body.memberUid:"";
   if(!target||target.length>128)return reply({error:"A valid member is required."},400);
   const current=await db.from("workspace_members").select("member_uid,email,role").eq("workspace_key","spark-ai").eq("member_uid",target).maybeSingle();if(current.error)throw current.error;
   if(!current.data)return reply({error:"Workspace member not found."},404);
   if(current.data.role==="founder")return reply({error:"Founder ownership cannot be removed."},403);
   const removed=await db.from("workspace_members").delete().eq("workspace_key","spark-ai").eq("member_uid",target).neq("role","founder").select("member_uid,email").maybeSingle();if(removed.error)throw removed.error;
   if(!removed.data)return reply({error:"Workspace membership was not removed."},409);
   const audit=await db.from("workspace_audit_log").insert({workspace_key:"spark-ai",actor_uid:uid,target_uid:target,action:"member_removed",metadata:{email:removed.data.email}});if(audit.error)throw audit.error;
   return reply({removed:true,accountDeleted:false});
  }
  if(action==="request_ownership_transfer"){
   if(!founder)return reply({error:"Only the active Founder can request ownership transfer."},403);
   if(!verified)return reply({error:"Verify your email before requesting ownership transfer."},403);
   const target=typeof body.proposedOwnerEmail==="string"?body.proposedOwnerEmail.trim().toLowerCase():"";
   const reason=typeof body.reason==="string"?body.reason.trim().slice(0,1000):"";
   const {data,error}=await db.rpc("request_ownership_transfer",{p_actor_uid:uid,p_proposed_owner_email:target,p_reason:reason});
   if(error)throw error;
   return reply({ownershipRequest:data},201);
  }
  if(action==="respond_ownership_transfer"){
   if(!active||!verified)return reply({error:"An active member with a verified email is required."},403);
   const requestId=typeof body.requestId==="string"?body.requestId:"";
   if(!/^[0-9a-f-]{36}$/i.test(requestId)||typeof body.accept!=="boolean")return reply({error:"A valid ownership request response is required."},400);
   const {data,error}=await db.rpc("respond_ownership_transfer",{p_actor_uid:uid,p_request_id:requestId,p_accept:body.accept});
   if(error)throw error;
   return reply({ownershipResponse:data});
  }
  if(action==="set_platform_controls"){
   if(!founder)return reply({error:"Only the Founder can change platform controls."},403);
   const lockdown=body.emergencyLockdown,chatOverride=body.chatEnabledOverride;
   const fields=["dailyRequestLimit","monthlyRequestLimit","monthlyInputTokenLimit","monthlyOutputTokenLimit"];
   const limits:Record<string,number|null>={};
   for(const field of fields){const value=body[field];if(value!==null&&(!Number.isInteger(value)||Number(value)<0||Number(value)>1000000000))return reply({error:"Usage limits must be whole numbers between 0 and 1,000,000,000, or null for unlimited."},400);limits[field]=value===null?null:Number(value);}
   if(typeof lockdown!=="boolean"||(chatOverride!==null&&typeof chatOverride!=="boolean"))return reply({error:"A valid lockdown state and chat activation override are required."},400);
   const {data,error}=await db.rpc("set_workspace_platform_controls",{p_actor_uid:uid,p_emergency_lockdown:lockdown,p_chat_enabled_override:chatOverride,p_daily_request_limit:limits.dailyRequestLimit,p_monthly_request_limit:limits.monthlyRequestLimit,p_monthly_input_token_limit:limits.monthlyInputTokenLimit,p_monthly_output_token_limit:limits.monthlyOutputTokenLimit});
   if(error)throw error;
   return reply({platformControls:data});
  }
  if(action==="list_audit"){
   if(!founder)return reply({error:"Only the Founder can view the workspace audit log."},403);const r=await db.from("workspace_audit_log").select("id,actor_uid,action,target_uid,metadata,created_at").eq("workspace_key","spark-ai").order("created_at",{ascending:false}).limit(100);if(r.error)throw r.error;return reply({events:r.data??[]});
  }
  return reply({error:"Unknown administration operation."},400);
 }catch(e){console.error("Spark AI admin operation failed",e instanceof Error?e.message:"unknown");return reply({error:"Spark AI administration request failed."},500)}
});