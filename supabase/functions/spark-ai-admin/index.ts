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
 let body:Record<string,unknown>;try{const raw=await req.text();if(raw.length>12000)return reply({error:"Request too large."},413);body=JSON.parse(raw);if(!body||typeof body!=="object"||Array.isArray(body))return reply({error:"Invalid request."},400)}catch{return reply({error:"Invalid JSON request."},400)}
 const action=typeof body.action==="string"?body.action:"";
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
  if(action==="get_workspace"){
   const {data:members,error}=await db.from("workspace_members").select("email,display_name,role,status,created_at,updated_at").eq("workspace_key","spark-ai").order("created_at");if(error)throw error;
   let invitations:unknown[]=[];if(founder){const r=await db.from("workspace_invitations").select("id,email,role,status,expires_at,created_at").eq("workspace_key","spark-ai").eq("status","pending").order("created_at",{ascending:false}).limit(100);if(r.error)throw r.error;invitations=r.data??[]}
   return reply({member:{email:m.email,role:m.role,status:m.status},members:members??[],invitations,permissions:{invite:founder,manageMembers:founder,viewAudit:founder}});
  }
  if(action==="create_invitation"){
   if(!founder)return reply({error:"Only the Founder can invite workspace administrators."},403);if(!verified)return reply({error:"Verify your email before inviting a member."},403);
   const target=typeof body.email==="string"?body.email.trim().toLowerCase():"",role=body.role==="member"?"member":"admin";
   if(target.length>320||!/^\S+@\S+\.\S+$/.test(target))return reply({error:"Enter a valid email address."},400);if(target===email)return reply({error:"You cannot invite your own Founder account."},400);
   const ex=await db.from("workspace_members").select("member_uid").eq("workspace_key","spark-ai").ilike("email",target).maybeSingle();if(ex.error)throw ex.error;if(ex.data)return reply({error:"This email already belongs to a workspace member."},409);
   const ins=await db.from("workspace_invitations").insert({workspace_key:"spark-ai",email:target,role,status:"pending",invited_by_uid:uid}).select("id,email,role,status,expires_at,created_at").single();
   if(ins.error){if(ins.error.code==="23505")return reply({error:"A pending invitation already exists for this email."},409);throw ins.error}
   const audit=await db.from("workspace_audit_log").insert({workspace_key:"spark-ai",actor_uid:uid,action:"member_invited",metadata:{invitation_id:ins.data.id,email:target,role}});
   if(audit.error){await db.from("workspace_invitations").delete().eq("id",ins.data.id);throw audit.error}
   return reply({invitation:ins.data,delivery:"not_sent",message:"Invitation saved. No email was sent; recipient can sign in with this verified email and accept it in Administration."},201);
  }
  if(action==="revoke_invitation"){
   if(!founder)return reply({error:"Only the Founder can revoke invitations."},403);const id=typeof body.invitationId==="string"?body.invitationId:"";if(!/^[0-9a-f-]{36}$/i.test(id))return reply({error:"Invalid invitation."},400);
   const r=await db.from("workspace_invitations").update({status:"revoked",updated_at:new Date().toISOString()}).eq("id",id).eq("workspace_key","spark-ai").eq("status","pending").select("id,email").maybeSingle();if(r.error)throw r.error;if(!r.data)return reply({error:"Pending invitation not found."},404);
   const a=await db.from("workspace_audit_log").insert({workspace_key:"spark-ai",actor_uid:uid,action:"invitation_revoked",metadata:{invitation_id:id,email:r.data.email}});if(a.error)throw a.error;return reply({revoked:true});
  }
  if(action==="set_member_status"){
   if(!founder)return reply({error:"Only the Founder can change member status."},403);const targetEmail=typeof body.email==="string"?body.email.trim().toLowerCase():"",status=body.status==="suspended"?"suspended":body.status==="active"?"active":"";
   if(!targetEmail||!status)return reply({error:"Provide a member email and valid status."},400);if(targetEmail===email)return reply({error:"Founder access cannot be changed here."},403);
   const t=await db.from("workspace_members").select("member_uid,email,role").eq("workspace_key","spark-ai").ilike("email",targetEmail).maybeSingle();if(t.error)throw t.error;if(!t.data||t.data.role==="founder")return reply({error:"Workspace member not found or protected."},404);
   const u=await db.from("workspace_members").update({status,updated_at:new Date().toISOString()}).eq("member_uid",t.data.member_uid).eq("workspace_key","spark-ai").select("email,role,status").single();if(u.error)throw u.error;
   const a=await db.from("workspace_audit_log").insert({workspace_key:"spark-ai",actor_uid:uid,action:status==="suspended"?"member_suspended":"member_reactivated",target_uid:t.data.member_uid,metadata:{email:t.data.email,role:t.data.role}});if(a.error)throw a.error;return reply({member:u.data});
  }
  if(action==="list_audit"){
   if(!founder)return reply({error:"Only the Founder can view the workspace audit log."},403);const r=await db.from("workspace_audit_log").select("id,actor_uid,action,target_uid,metadata,created_at").eq("workspace_key","spark-ai").order("created_at",{ascending:false}).limit(100);if(r.error)throw r.error;return reply({events:r.data??[]});
  }
  return reply({error:"Unknown administration operation."},400);
 }catch(e){console.error("Spark AI admin operation failed",e instanceof Error?e.message:"unknown");return reply({error:"Spark AI administration request failed."},500)}
});