import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {createRemoteJWKSet,jwtVerify} from "npm:jose@6.1.0";
import {createClient} from "npm:@supabase/supabase-js@2.57.4";

const FIREBASE_PROJECT_ID="spark-stack-academy-ssa";
const issuer=`https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
const jwks=createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const allowedScopes=new Set(["workspace.read","workspace.write","knowledge.read","knowledge.write","workflow.read","workflow.write"]);
function reply(data:unknown,status=200){return new Response(JSON.stringify(data),{status,headers:cors});}
async function getUid(request:Request):Promise<string|null>{
 const match=/^Bearer ([A-Za-z0-9._~-]+)$/.exec(request.headers.get("authorization")??"");
 if(!match)return null;
 try{const {payload}=await jwtVerify(match[1],jwks,{issuer,audience:FIREBASE_PROJECT_ID,algorithms:["RS256"],clockTolerance:5});return typeof payload.sub==="string"&&payload.sub.length>0&&payload.sub.length<=128?payload.sub:null;}catch{return null;}
}
type Schema=Record<string,unknown>;
function validateSchema(schema:unknown):string|null{
 if(!schema||typeof schema!=="object"||Array.isArray(schema))return "schema_not_object";
 const s=schema as Schema,props=s.properties;
 if(s.type!=="object"||s.additionalProperties!==false||!props||typeof props!=="object"||Array.isArray(props)||Object.keys(props).length>20)return "schema_shape_invalid";
 const allowedFieldKeys=new Set(["type","description","enum","minimum","maximum","minLength","maxLength"]);
 for(const [key,value] of Object.entries(props as Record<string,unknown>)){
  if(!/^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(key)||!value||typeof value!=="object"||Array.isArray(value))return "schema_field_invalid";
  const field=value as Schema;
  if(!["string","number","integer","boolean"].includes(String(field.type))||Object.keys(field).some(k=>!allowedFieldKeys.has(k)))return "schema_field_type_or_keyword_invalid";
  if(field.description!==undefined&&(typeof field.description!=="string"||field.description.length>240))return "schema_description_invalid";
  if(field.enum!==undefined&&(!Array.isArray(field.enum)||field.enum.length===0||field.enum.length>20||field.enum.some(v=>!["string","number","boolean"].includes(typeof v))))return "schema_enum_invalid";
  for(const key of ["minimum","maximum","minLength","maxLength"]){if(field[key]!==undefined&&(typeof field[key]!=="number"||!Number.isFinite(field[key])))return "schema_bound_invalid";}
  if(typeof field.minimum==="number"&&typeof field.maximum==="number"&&field.minimum>field.maximum)return "schema_range_invalid";
  if(typeof field.minLength==="number"&&typeof field.maxLength==="number"&&field.minLength>field.maxLength)return "schema_length_range_invalid";
 }
 if(s.required!==undefined&&(!Array.isArray(s.required)||s.required.some(k=>typeof k!=="string"||!Object.prototype.hasOwnProperty.call(props,k))))return "schema_required_invalid";
 return null;
}
function validateInput(schema:unknown,input:unknown):string|null{
 const schemaError=validateSchema(schema);if(schemaError)return schemaError;
 if(!input||typeof input!=="object"||Array.isArray(input))return "input_must_be_object";
 const s=schema as Schema,props=s.properties as Record<string,Schema>,value=input as Record<string,unknown>;
 if(JSON.stringify(value).length>12000)return "input_too_large";
 const required=Array.isArray(s.required)?s.required as string[]:[];
 if(required.some(key=>!Object.prototype.hasOwnProperty.call(value,key)))return "required_field_missing";
 if(Object.keys(value).some(key=>!Object.prototype.hasOwnProperty.call(props,key)))return "additional_property_denied";
 for(const [key,item] of Object.entries(value)){
  const field=props[key],type=field.type;
  if(type==="string"&&typeof item!=="string")return "field_type_invalid";
  if(type==="number"&&(typeof item!=="number"||!Number.isFinite(item)))return "field_type_invalid";
  if(type==="integer"&&(typeof item!=="number"||!Number.isInteger(item)))return "field_type_invalid";
  if(type==="boolean"&&typeof item!=="boolean")return "field_type_invalid";
  if(Array.isArray(field.enum)&&!field.enum.some(v=>v===item))return "field_enum_invalid";
  if(typeof item==="string"&&typeof field.minLength==="number"&&item.length<field.minLength)return "field_too_short";
  if(typeof item==="string"&&typeof field.maxLength==="number"&&item.length>field.maxLength)return "field_too_long";
  if(typeof item==="number"&&typeof field.minimum==="number"&&item<field.minimum)return "field_below_minimum";
  if(typeof item==="number"&&typeof field.maximum==="number"&&item>field.maximum)return "field_above_maximum";
 }
 return null;
}
type Policy={ownerUid:string;toolOwnerUid:string;enabled:boolean;requiresApproval:boolean;approvalStatus:string|null;requestedScopes:string[];grantedScopes:string[];inputSchema:unknown;input:unknown};
function authorize(policy:Policy):{allowed:boolean;reason:string}{
 if(policy.ownerUid!==policy.toolOwnerUid)return {allowed:false,reason:"owner_mismatch"};
 if(!policy.enabled)return {allowed:false,reason:"tool_disabled"};
 if(policy.requiresApproval&&policy.approvalStatus!=="approved")return {allowed:false,reason:"approval_required"};
 if(!Array.isArray(policy.requestedScopes)||policy.requestedScopes.length===0||policy.requestedScopes.some(scope=>!allowedScopes.has(scope)))return {allowed:false,reason:"scope_not_allowlisted"};
 if(!Array.isArray(policy.grantedScopes)||policy.requestedScopes.some(scope=>!policy.grantedScopes.includes(scope)))return {allowed:false,reason:"scope_not_granted"};
 const inputError=validateInput(policy.inputSchema,policy.input);
 if(inputError)return {allowed:false,reason:inputError};
 return {allowed:true,reason:"policy_checks_passed"};
}
function runChecks(uid:string){
 const schema={type:"object",properties:{query:{type:"string",minLength:1,maxLength:80},limit:{type:"integer",minimum:1,maximum:10},mode:{type:"string",enum:["title","content"]}},required:["query"],additionalProperties:false};
 const base:Policy={ownerUid:uid,toolOwnerUid:uid,enabled:true,requiresApproval:true,approvalStatus:"approved",requestedScopes:["knowledge.read"],grantedScopes:["knowledge.read"],inputSchema:schema,input:{query:"Spark AI",limit:5,mode:"title"}};
 const cases=[
  {id:"default_deny",label:"Disabled tools are denied",expected:"tool_disabled",policy:{...base,enabled:false}},
  {id:"approval_gate",label:"Pending approval is denied",expected:"approval_required",policy:{...base,approvalStatus:"pending"}},
  {id:"owner_isolation",label:"Cross-owner access is denied",expected:"owner_mismatch",policy:{...base,toolOwnerUid:"synthetic-other-owner"}},
  {id:"scope_allowlist",label:"Unknown permission scopes are denied",expected:"scope_not_allowlisted",policy:{...base,requestedScopes:["admin.root"]}},
  {id:"scope_least_privilege",label:"Un-granted scopes are denied",expected:"scope_not_granted",policy:{...base,requestedScopes:["knowledge.read","knowledge.write"]}},
  {id:"schema_valid",label:"Valid typed input passes policy simulation",expected:"policy_checks_passed",policy:base},
  {id:"schema_extra_property",label:"Additional input properties are denied",expected:"additional_property_denied",policy:{...base,input:{query:"Spark AI",unexpected:"blocked"}}},
  {id:"schema_wrong_type",label:"Wrong input types are denied",expected:"field_type_invalid",policy:{...base,input:{query:"Spark AI",limit:"five"}}},
  {id:"schema_enum",label:"Values outside declared enums are denied",expected:"field_enum_invalid",policy:{...base,input:{query:"Spark AI",mode:"execute"}}},
  {id:"schema_required",label:"Missing required fields are denied",expected:"required_field_missing",policy:{...base,input:{limit:5}}},
  {id:"schema_bounds",label:"Numeric bounds are enforced",expected:"field_above_maximum",policy:{...base,input:{query:"Spark AI",limit:99}}}
 ];
 const results=cases.map(test=>{const actual=authorize(test.policy as Policy);return {id:test.id,label:test.label,passed:actual.reason===test.expected,expected:test.expected,actual:actual.reason};});
 return {suite:"spark-ai-tool-authorization-v1",mode:"dry_run_policy_simulation",ownerBound:true,checks:results,passed:results.filter(x=>x.passed).length,failed:results.filter(x=>!x.passed).length,total:results.length,executionInvoked:false,externalCalls:0,modelCalls:0,writesPerformed:0,toolsRemainDisabled:true};
}
Deno.serve(async(request:Request)=>{
 if(request.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(request.method!=="POST")return reply({error:"Method not allowed."},405);
 const uid=await getUid(request);if(!uid)return reply({error:"Your session has expired. Sign in again."},401);
 let body:Record<string,unknown>;try{const raw=await request.text();if(raw.length>2000)return reply({error:"Request is too large."},413);body=JSON.parse(raw);if(!body||typeof body!=="object"||Array.isArray(body))return reply({error:"Invalid request."},400);}catch{return reply({error:"Invalid JSON request."},400);}
 if(body.action!=="run_security_checks")return reply({error:"Unknown security operation."},400);
 const url=Deno.env.get("SUPABASE_URL");
 let secret:string|null=null;
 try{const keys=JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")??"{}");secret=typeof keys.default==="string"?keys.default:null;}catch{}
 secret=secret??Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")??null;
 if(!url||!secret)return reply({error:"Security audit data service is not configured."},503);
 const clientOptions:Record<string,unknown>={db:{schema:"spark_ai"},auth:{autoRefreshToken:false,persistSession:false}};
 if(secret.startsWith("sb_secret_"))clientOptions.global={headers:{Authorization:""}};
 const db=createClient(url,secret,clientOptions as Parameters<typeof createClient>[2]);
 const [{data:tools,error:toolsError},{data:approvals,error:approvalsError}]=await Promise.all([
  db.from("tool_definitions").select("owner_uid,slug,permission_scopes,enabled,requires_approval,execution_kind,input_schema").eq("owner_uid",uid).limit(100),
  db.from("approval_requests").select("owner_uid,tool_slug,requested_scope,status").eq("owner_uid",uid).limit(100)
 ]);
 if(toolsError||approvalsError)return reply({error:"The owner-scoped security audit could not read tool metadata."},500);
 const registered=tools??[],reviews=approvals??[];
 const bySlug=new Map<string,typeof registered[number]>();
 for(const tool of registered)bySlug.set(tool.slug,tool);
 const dbChecks=[
  {id:"db_owner_scope",label:"Registered tool records are scoped to this signed-in owner",passed:registered.every(tool=>tool.owner_uid===uid),expected:"all returned tool owners match session",actual:registered.length+" owner-scoped tool record(s)"},
  {id:"db_tools_disabled",label:"Every registered tool remains disabled",passed:registered.every(tool=>tool.enabled===false),expected:"enabled=false for every tool",actual:registered.filter(tool=>tool.enabled===true).length+" enabled of "+registered.length},
  {id:"db_approval_required",label:"Every registered tool requires human approval",passed:registered.every(tool=>tool.requires_approval===true),expected:"requires_approval=true for every tool",actual:registered.filter(tool=>tool.requires_approval!==true).length+" tool(s) missing approval requirement"},
  {id:"db_manual_only",label:"Registered tools have no active execution adapter",passed:registered.every(tool=>tool.execution_kind==="manual"),expected:"execution_kind=manual",actual:registered.filter(tool=>tool.execution_kind!=="manual").length+" non-manual of "+registered.length},
  {id:"db_scope_allowlist",label:"Stored permission scopes remain allowlisted",passed:registered.every(tool=>Array.isArray(tool.permission_scopes)&&tool.permission_scopes.every((scope:string)=>allowedScopes.has(scope))),expected:"all stored scopes are allowlisted",actual:registered.length+" tool record(s) inspected"},
  {id:"db_schema_restricted",label:"Stored tool schemas use the restricted schema format",passed:registered.every(tool=>validateSchema(tool.input_schema)===null),expected:"all stored schemas pass restricted validation",actual:registered.filter(tool=>validateSchema(tool.input_schema)!==null).length+" invalid schema(s)"},
  {id:"db_approval_scope_link",label:"Approval requests match their registered tool and scopes",passed:reviews.every(review=>{const tool=bySlug.get(review.tool_slug);return !!tool&&Array.isArray(review.requested_scope)&&review.requested_scope.length>0&&review.requested_scope.every((scope:string)=>tool.permission_scopes.includes(scope));}),expected:"every review matches an owned tool and its scopes",actual:reviews.length+" owner-scoped approval record(s) inspected"},
  {id:"db_approval_no_enable",label:"Approved reviews do not enable registered tools",passed:reviews.filter(review=>review.status==="approved").every(review=>{const tool=bySlug.get(review.tool_slug);return !!tool&&tool.enabled===false;}),expected:"approved reviews leave tools disabled",actual:reviews.filter(review=>review.status==="approved").length+" approved review(s); "+registered.filter(tool=>tool.enabled===true).length+" enabled tool(s)"}
 ];
 const policy=runChecks(uid);
 const checks=[...policy.checks,...dbChecks];
 return reply({...policy,mode:"read_only_owner_audit_plus_policy_simulation",checks,passed:checks.filter(item=>item.passed).length,failed:checks.filter(item=>!item.passed).length,total:checks.length,databaseRecords:{tools:registered.length,approvals:reviews.length},executionInvoked:false,externalCalls:0,modelCalls:0,writesPerformed:0,toolsRemainDisabled:registered.every(tool=>tool.enabled===false)});
});
