"use client";

import {useCallback,useEffect,useState} from "react";
import {useSparkAuth} from "@/components/auth-provider";
import {Activity,Bot,Save,ShieldCheck,Workflow} from "lucide-react";

type WorkflowRecord={id:string;name:string;description:string;version:number;status:string;definition:Record<string,unknown>;updated_at:string};
type AgentRecord={id:string;name:string;description:string;instructions:string;workflow_id:string|null;status:string};
type WorkflowVersion={id:string;workflow_id:string;version:number;name:string;description:string;definition:Record<string,unknown>;created_at:string};
const agentTemplates=[
 {name:"Research Assistant",description:"Organises research questions, evidence and concise findings.",instructions:"You are a research assistant. Clarify the question, distinguish facts from assumptions, organise evidence, state uncertainty, and provide a concise structured brief."},
 {name:"Writing Editor",description:"Helps draft, revise and improve written work.",instructions:"You are a writing editor. Preserve the author's intent, improve clarity and structure, flag unsupported claims, and return polished drafts with a concise explanation of important edits."},
 {name:"Coding Reviewer",description:"Reviews code for correctness, maintainability and security.",instructions:"You are a careful code reviewer. Identify correctness, security, performance and maintainability issues. Explain impact, prioritise findings, and propose focused fixes. Never claim tests passed unless they were run."},
 {name:"Knowledge Assistant",description:"Answers from the user's saved knowledge sources.",instructions:"You are a knowledge assistant. Prefer the user's explicitly supplied source material, distinguish source facts from general knowledge, cite document sections when available, and say when the knowledge base does not contain an answer."}
];
type Props={mode:"studio"|"agents"};

export default function StudioBuilder({mode}:Props){
 const {user}=useSparkAuth();
 const [workflows,setWorkflows]=useState<WorkflowRecord[]>([]);
 const [agents,setAgents]=useState<AgentRecord[]>([]);
 const [versionWorkflow,setVersionWorkflow]=useState<string>("");
 const [versions,setVersions]=useState<WorkflowVersion[]>([]);
 const [versionsLoading,setVersionsLoading]=useState(false);
 const [name,setName]=useState("");
 const [description,setDescription]=useState("");
 const [goal,setGoal]=useState("");
 const [steps,setSteps]=useState("[]");
 const [instructions,setInstructions]=useState("");
 const [workflowId,setWorkflowId]=useState("");
 const [editingId,setEditingId]=useState("");
 const [loading,setLoading]=useState(true);
 const [saving,setSaving]=useState(false);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");

 const request=useCallback(async(path:string,method="GET",body?:Record<string,unknown>)=>{
  if(!user)throw new Error("Sign in to continue.");
  const token=await user.getIdToken();
  const response=await fetch(path,{method,headers:{Authorization:`Bearer ${token}`,...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{}),cache:"no-store"});
  const data=await response.json();
  if(!response.ok)throw new Error(typeof data.error==="string"?data.error:"The request could not be completed.");
  return data;
 },[user]);
 const refresh=useCallback(async()=>{
  if(!user)return;
  setLoading(true);setError("");
  try{
   const [w,a]=await Promise.all([request("/api/studio/workflows"),request("/api/studio/agents")]);
   setWorkflows(Array.isArray(w.workflows)?w.workflows:[]);
   setAgents(Array.isArray(a.agents)?a.agents:[]);
  }catch(e){setError(e instanceof Error?e.message:"Could not load Studio data.");}
  finally{setLoading(false);}
 },[user,request]);
 useEffect(()=>{void refresh();},[refresh]);
 function reset(){
  setEditingId("");setName("");setDescription("");setGoal("");setSteps("[]");setInstructions("");setWorkflowId("");setNotice("");setError("");
 }
 async function saveWorkflow(){
  setSaving(true);setError("");setNotice("");
  try{
   let parsed:unknown;try{parsed=JSON.parse(steps);}catch{throw new Error("Steps must be valid JSON.");}
   if(!Array.isArray(parsed))throw new Error("Workflow steps must be a JSON array.");
   const result=await request("/api/studio/workflows","POST",{id:editingId||undefined,name,description,definition:{version:1,goal,steps:parsed}});
   setNotice(`Draft saved · version ${result.workflow.version}`);reset();await refresh();
  }catch(e){setError(e instanceof Error?e.message:"Could not save workflow.");}
  finally{setSaving(false);}
 }
 async function saveAgent(){
  setSaving(true);setError("");setNotice("");
  try{
   await request("/api/studio/agents","POST",{id:editingId||undefined,name,description,instructions,workflowId:workflowId||null});
   setNotice("Agent draft saved.");reset();await refresh();
  }catch(e){setError(e instanceof Error?e.message:"Could not save agent.");}
  finally{setSaving(false);}
 }
 async function showVersions(item:WorkflowRecord){
  if(!user)return;setVersionWorkflow(item.id);setVersionsLoading(true);setError("");
  try{const data=await request(`/api/studio/workflows?workflowId=${encodeURIComponent(item.id)}`);setVersions(Array.isArray(data.versions)?data.versions:[]);}
  catch(e){setError(e instanceof Error?e.message:"Could not load workflow versions.");}
  finally{setVersionsLoading(false);}
 }
 function restoreVersion(item:WorkflowVersion){
  setEditingId(item.workflow_id);setName(item.name);setDescription(item.description||"");setGoal(String(item.definition.goal||""));setSteps(JSON.stringify(item.definition.steps||[],null,2));setNotice(`Version ${item.version} loaded. Save to create a new version; history remains unchanged.`);setVersionWorkflow("");
 }
 function editWorkflow(item:WorkflowRecord){
  setEditingId(item.id);setName(item.name);setDescription(item.description||"");setGoal(String(item.definition.goal||""));setSteps(JSON.stringify(item.definition.steps||[],null,2));setNotice("");
 }
 function editAgent(item:AgentRecord){
  setEditingId(item.id);setName(item.name);setDescription(item.description||"");setInstructions(item.instructions||"");setWorkflowId(item.workflow_id||"");setNotice("");
 }
 const isStudio=mode==="studio";
 return <div className="studio-page">
  <style jsx>{`
   .studio-page{width:min(100%,1120px);margin:0 auto;padding:42px 42px 36px;flex:1;color:#eeeae1}
   .studio-head{display:flex;justify-content:space-between;align-items:flex-start;gap:18px;margin-bottom:24px}
   .studio-head h1{font:700 clamp(34px,4vw,48px) Manrope,sans-serif;letter-spacing:-2px;margin:10px 0 7px}.studio-head h1 span{color:var(--gold)}
   .studio-head p{font-size:12px;color:#9294a0;line-height:1.7;margin:0;max-width:650px}
   .studio-refresh{display:flex;align-items:center;gap:8px;padding:10px 13px;border:1px solid #51452f;border-radius:8px;background:#d6ad6312;color:#e2c17e;font-size:10px}
   .studio-grid{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(280px,.95fr);gap:15px;align-items:start}
   .studio-panel{border:1px solid #302f37;border-radius:12px;background:linear-gradient(135deg,#191a20,#121319);padding:19px}
   .studio-panel h2{font:650 15px Manrope,sans-serif;margin:0 0 7px;color:#f0ece4}
   .studio-panel>p{font-size:10px;color:#90929e;line-height:1.65;margin:0 0 17px}
   .studio-field{display:flex;flex-direction:column;gap:7px;margin:13px 0}
   .studio-field label{font-size:9px;letter-spacing:.8px;color:#b9ad98;font-weight:700}
   .studio-field input,.studio-field textarea,.studio-field select{width:100%;border:1px solid #373640;border-radius:8px;background:#101116;color:#eeeae1;padding:11px 12px;font:11px 'DM Sans',sans-serif;outline:none}
   .studio-field textarea{min-height:92px;resize:vertical;line-height:1.6}.studio-field input:focus,.studio-field textarea:focus,.studio-field select:focus{border-color:#a2824e}
   .studio-actions{display:flex;gap:8px;align-items:center;margin-top:16px}
   .studio-save,.studio-cancel{display:flex;align-items:center;justify-content:center;gap:8px;padding:10px 13px;border-radius:8px;font-size:10px}
   .studio-save{border:1px solid #a9874e;background:linear-gradient(120deg,#e2c17e,#ad8444);color:#17130d;font-weight:700}.studio-save:disabled{opacity:.55;cursor:wait}
   .studio-cancel{border:1px solid #373640;background:#191a20;color:#aaa9b1}
   .studio-records{display:flex;flex-direction:column;gap:8px}
   .studio-record{display:flex;align-items:center;gap:10px;padding:12px;border:1px solid #2d2d36;border-radius:9px;background:#14151b}
   .studio-record-icon{height:34px;width:34px;flex:none;display:grid;place-items:center;border-radius:9px;background:#d6ad6315;color:var(--gold)}
   .studio-record-copy{min-width:0;flex:1}.studio-record-copy strong{display:block;font-size:10px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.studio-record-copy small{display:block;font-size:9px;color:#858794;margin-top:5px}
   .studio-edit{border:1px solid #4a412f;background:#d6ad6310;color:#dfc17f;padding:7px 9px;border-radius:7px;font-size:9px}
   .studio-empty{padding:24px 15px;text-align:center;border:1px dashed #38343b;border-radius:9px;color:#9294a0;font-size:10px;line-height:1.7}
   .studio-policy{display:flex;gap:10px;padding:13px 15px;margin-bottom:15px;border:1px solid #4b412e;border-radius:9px;background:#d6ad630b;color:#b8ad99;font-size:10px;line-height:1.7}
   .studio-policy svg{flex:none;color:var(--gold);margin-top:1px}
   .studio-error{padding:10px 12px;margin-bottom:13px;border:1px solid #754b4b;border-radius:8px;background:#241819;color:#e7b4b4;font-size:10px;line-height:1.6}
   .studio-notice{padding:10px 12px;margin-bottom:13px;border:1px solid #4d654f;border-radius:8px;background:#17221a;color:#a7d1af;font-size:10px}
   .agent-template-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:12px 0 16px}.agent-template{padding:11px;border:1px solid #34333c;border-radius:8px;background:#14151b;text-align:left;color:#e6e1d8}.agent-template strong{display:block;font-size:10px;margin-bottom:4px}.agent-template small{display:block;font-size:9px;line-height:1.5;color:#9294a0}.agent-template:hover{border-color:#8a7047}@media(max-width:760px){.agent-template-grid{grid-template-columns:1fr}}
   .studio-version-panel{margin-top:18px;padding-top:16px;border-top:1px solid #302f37}.studio-version-panel h2{font:650 13px Manrope,sans-serif;margin:0 0 6px}.studio-version-panel>p{font-size:9px;color:#9294a0;line-height:1.6;margin:0 0 12px}.studio-status{font-size:8px;letter-spacing:.7px;color:#d9bd7b;border:1px solid #5b5039;background:#d6ad6310;border-radius:20px;padding:4px 7px}
   @media(max-width:850px){.studio-grid{grid-template-columns:1fr}}
   @media(max-width:760px){.studio-page{padding:30px 18px 22px}.studio-head{align-items:flex-start}.studio-head p{max-width:260px}.studio-refresh{padding:9px}.studio-panel{padding:15px}}
  `}</style>
  <div className="studio-head"><div><div className="eyebrow"><span className="eyebrow-line"/> {isStudio?"PROMPT DESIGN & WORKFLOW BUILDER":"AGENT CONFIGURATION"}</div><h1>{isStudio?"AI Studio":"AI Agents"}<span>.</span></h1><p>{isStudio?"Design reusable prompts and structured workflows. Saved items remain private drafts; execution is disabled in this preview.":"Create private agent profiles and attach a workflow. Agents are not executable in this milestone slice."}</p></div><button className="studio-refresh" onClick={()=>void refresh()} disabled={loading}><Activity size={14}/>{loading?"Loading…":"Refresh"}</button></div>
  <div className="studio-policy"><ShieldCheck size={16}/><span><strong>Execution safety is active.</strong> Draft creation only. No tool can run, connect to an external account, access secrets, or execute generated code from this screen. Consequential actions will require explicit scopes and human approval.</span></div>
  {error&&<div className="studio-error" role="alert">{error}</div>}{notice&&<div className="studio-notice" role="status">{notice}</div>}
  {!isStudio&&<section className="studio-panel" style={{marginBottom:15}}>
   <h2>Start with an agent template</h2><p>Choose a starting role, then customise its instructions before saving your private draft.</p>
   <div className="agent-template-grid">{agentTemplates.map(template=><button className="agent-template" key={template.name} onClick={()=>{setEditingId("");setName(template.name);setDescription(template.description);setInstructions(template.instructions);setWorkflowId("");setNotice("Template loaded. Review the instructions and save your agent draft.");setError("");}}><strong>{template.name}</strong><small>{template.description}</small></button>)}</div>
  </section>}
  <div className="studio-grid">
   <section className="studio-panel">
    <h2>{isStudio?(editingId?"Edit workflow draft":"Create a workflow"):(editingId?"Edit agent draft":"Create an agent")}</h2>
    <p>{isStudio?"Describe the outcome, then define ordered steps as structured JSON. This editor saves configuration only.":"Define the agent's role and instructions. You can link it to one of your saved workflow drafts."}</p>
    <div className="studio-field"><label>NAME</label><input value={name} onChange={e=>setName(e.target.value)} maxLength={120} placeholder={isStudio?"e.g. Research and briefing workflow":"e.g. Research assistant"}/></div>
    <div className="studio-field"><label>DESCRIPTION</label><input value={description} onChange={e=>setDescription(e.target.value)} maxLength={2000} placeholder="What is this designed to do?"/></div>
    {isStudio?<><div className="studio-field"><label>PRIMARY GOAL / PROMPT</label><textarea value={goal} onChange={e=>setGoal(e.target.value)} maxLength={12000} placeholder="Describe the desired outcome, constraints, and expected output."/></div><div className="studio-field"><label>WORKFLOW STEPS · JSON ARRAY</label><textarea value={steps} onChange={e=>setSteps(e.target.value)} spellCheck={false} placeholder='[{"id":"step-1","type":"prompt","title":"Draft"}]'/></div></>:<><div className="studio-field"><label>AGENT INSTRUCTIONS</label><textarea value={instructions} onChange={e=>setInstructions(e.target.value)} maxLength={12000} placeholder="Define the agent's purpose, boundaries, and response style."/></div><div className="studio-field"><label>LINK WORKFLOW</label><select value={workflowId} onChange={e=>setWorkflowId(e.target.value)}><option value="">No workflow attached</option>{workflows.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></div></>}
    <div className="studio-actions"><button className="studio-save" onClick={()=>void(isStudio?saveWorkflow():saveAgent())} disabled={saving||!name.trim()}><Save size={14}/>{saving?"Saving…":"Save draft"}</button><button className="studio-cancel" onClick={reset}>Clear</button></div>
   </section>
   <section className="studio-panel"><h2>{isStudio?"Your workflow drafts":"Your agent drafts"}</h2><p>Private to your signed-in account. Updates create a new workflow draft version.</p>
    <div className="studio-records">{loading?<div className="studio-empty">Loading saved drafts…</div>:isStudio?(workflows.length?workflows.map(item=><article className="studio-record" key={item.id}><span className="studio-record-icon"><Workflow size={16}/></span><span className="studio-record-copy"><strong>{item.name}</strong><small>Version {item.version} · Updated {new Date(item.updated_at).toLocaleDateString()}</small></span><span className="studio-status">DRAFT</span><button className="studio-edit" onClick={()=>void showVersions(item)}>Versions</button><button className="studio-edit" onClick={()=>editWorkflow(item)}>Edit</button></article>):<div className="studio-empty">No workflow drafts yet. Create one using the editor.</div>):(agents.length?agents.map(item=><article className="studio-record" key={item.id}><span className="studio-record-icon"><Bot size={16}/></span><span className="studio-record-copy"><strong>{item.name}</strong><small>{item.workflow_id?"Workflow attached":"No workflow attached"} · Draft</small></span><span className="studio-status">DRAFT</span><button className="studio-edit" onClick={()=>editAgent(item)}>Edit</button></article>):<div className="studio-empty">No agent drafts yet. Create one using the editor.</div>)}</div>
    {isStudio&&versionWorkflow&&<div className="studio-version-panel"><h2>Version history</h2><p>Immutable snapshots. Loading an older version places its contents in the editor; saving creates a new version rather than overwriting history.</p>{versionsLoading?<div className="studio-empty">Loading versions…</div>:versions.length?versions.map(v=><article className="studio-record" key={v.id}><span className="studio-record-copy"><strong>Version {v.version} · {v.name}</strong><small>{new Date(v.created_at).toLocaleString()}</small></span><button className="studio-edit" onClick={()=>restoreVersion(v)}>Load version</button></article>):<div className="studio-empty">No saved snapshots found.</div>}<button className="studio-cancel" onClick={()=>setVersionWorkflow("")}>Close history</button></div>}
   </section>
  </div>
 </div>;
}
