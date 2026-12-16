"use client";
import {useEffect,useState} from "react";
import {useSparkAuth} from "@/components/auth-provider";
import {FREE_CHAT_MODELS,DEFAULT_FREE_CHAT_MODEL} from "@/lib/spark-ai/models";
type Settings={workspace_name:string;theme:"dark";default_model:string;notifications:{securityAlerts:boolean;usageAlerts:boolean;productUpdates:boolean};updated_at:string|null};
const defaults:Settings={workspace_name:"Spark AI Workspace",theme:"dark",default_model:DEFAULT_FREE_CHAT_MODEL,notifications:{securityAlerts:true,usageAlerts:true,productUpdates:false},updated_at:null};
export default function SettingsCenter({onDefaultModelChange}:{onDefaultModelChange:(model:string)=>void}){
 const {user}=useSparkAuth();
 const [settings,setSettings]=useState<Settings>(defaults),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[founderBusy,setFounderBusy]=useState(false),[founderNotice,setFounderNotice]=useState(""),[founderError,setFounderError]=useState("");
 useEffect(()=>{let live=true;async function load(){if(!user){setLoading(false);return}try{const token=await user.getIdToken();const res=await fetch("/api/settings",{headers:{Authorization:"Bearer "+token},cache:"no-store"});const data=await res.json();if(!res.ok)throw new Error(data.error||"Could not load settings.");const next={...defaults,...(data.settings||{}),notifications:{...defaults.notifications,...(data.settings?.notifications||{})}} as Settings;if(live){setSettings(next);onDefaultModelChange(next.default_model)}}catch(e){if(live)setError(e instanceof Error?e.message:"Could not load settings.")}finally{if(live)setLoading(false)}}void load();return()=>{live=false}},[user,onDefaultModelChange]);
 async function claimFounder(){
  if(!user)return;
  setFounderBusy(true);setFounderError("");setFounderNotice("");
  try{
   const token=await user.getIdToken();
   const res=await fetch("/api/admin/bootstrap",{method:"POST",headers:{Authorization:"Bearer "+token}});
   const data=await res.json();
   if(!res.ok)throw new Error(data.error||"Founder ownership could not be verified.");
   setFounderNotice(data.alreadyClaimed?"Founder ownership is already active for this account.":"Founder ownership has been established for this account.");
  }catch(e){setFounderError(e instanceof Error?e.message:"Founder ownership could not be established.");}
  finally{setFounderBusy(false);}
 }
 function updateNotification(key:keyof Settings["notifications"],value:boolean){setSettings(s=>({...s,notifications:{...s.notifications,[key]:value}}));setNotice("")}
 async function save(){if(!user)return;setSaving(true);setError("");setNotice("");try{const token=await user.getIdToken();const res=await fetch("/api/settings",{method:"PUT",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({workspaceName:settings.workspace_name,defaultModel:settings.default_model,notifications:settings.notifications})});const data=await res.json();if(!res.ok)throw new Error(data.error||"Could not save settings.");const next={...defaults,...data.settings,notifications:{...defaults.notifications,...data.settings.notifications}} as Settings;setSettings(next);onDefaultModelChange(next.default_model);setNotice("Settings saved successfully.")}catch(e){setError(e instanceof Error?e.message:"Could not save settings.")}finally{setSaving(false)}}
 return <div className="settings-page"><style jsx>{`
 .settings-page{width:min(100%,1050px);margin:0 auto;padding:42px 42px 34px;flex:1;color:#eeeae1}
 .head{margin-bottom:25px}.eyebrow{font-size:9px;letter-spacing:1.6px;color:#c9a55f}.head h1{font:700 clamp(34px,4vw,48px) Manrope,sans-serif;letter-spacing:-2px;margin:9px 0 7px}.head h1 span{color:#d6ad63}.head p,.muted{font-size:11px;line-height:1.7;color:#9294a0;margin:0}
 .section{border:1px solid #302f37;border-radius:12px;background:linear-gradient(125deg,#191a20,#13141a);padding:21px;margin-bottom:13px}.section h2{font:600 14px Manrope,sans-serif;margin:0 0 5px}.section>p{margin:0 0 18px;color:#9294a0;font-size:10px;line-height:1.6}
 .field{display:grid;gap:7px;margin:14px 0}.field label,.toggle strong{font-size:10px;color:#e8e4dc}.field input,.field select{width:100%;height:42px;border:1px solid #393842;border-radius:8px;background:#101116;color:#eeeae1;padding:0 12px;font:inherit;font-size:11px;outline:none}.field input:focus,.field select:focus{border-color:#b99452}
 .toggle{display:flex;align-items:center;justify-content:space-between;gap:15px;padding:12px 0;border-top:1px solid #292a32}.toggle:first-of-type{border-top:0}.toggle small{display:block;color:#858794;font-size:9px;margin-top:4px}.toggle input{accent-color:#d6ad63;width:16px;height:16px}
 .actions{display:flex;align-items:center;gap:12px;margin-top:17px}.save{border:1px solid #8f713d;border-radius:8px;background:linear-gradient(110deg,#d6ad63,#b98d46);color:#17130d;font-weight:700;font-size:10px;padding:12px 18px}.save:disabled{opacity:.55}.status{font-size:10px;color:#b8d6b8}.error{padding:10px 12px;border:1px solid #754b4b;border-radius:8px;background:#241819;color:#e7b4b4;font-size:10px;margin-bottom:12px}.locked{border:1px solid #51452f;background:#d6ad630b;border-radius:9px;padding:12px;color:#c9ad78;font-size:10px;line-height:1.6}
 @media(max-width:760px){.settings-page{padding:30px 18px 22px}.section{padding:17px}.actions{align-items:flex-start;flex-direction:column}}
 `}</style>
 <header className="head"><div className="eyebrow">WORKSPACE CONTROL CENTRE</div><h1>Settings<span>.</span></h1><p>Manage workspace preferences, free-model defaults and notification preferences.</p></header>
 {error&&<div className="error" role="alert">{error}</div>}
 {loading?<div className="section muted">Loading your saved settings…</div>:<>
 <section className="section"><h2>Workspace preferences</h2><p>These preferences belong to your signed-in Spark AI account.</p><div className="field"><label htmlFor="workspace-name">Workspace display name</label><input id="workspace-name" maxLength={80} value={settings.workspace_name} onChange={e=>setSettings(s=>({...s,workspace_name:e.target.value}))}/></div><div className="field"><label htmlFor="default-model">Default chat model</label><select id="default-model" value={settings.default_model} onChange={e=>setSettings(s=>({...s,default_model:e.target.value}))}>{FREE_CHAT_MODELS.map(m=><option key={m.id} value={m.id}>{m.name} · {m.provider}</option>)}</select><small className="muted">Only models on Spark AI’s approved free-model allowlist can be selected. Server-side zero-price verification still applies before every provider request.</small></div></section>
 <section className="section"><h2>Notifications</h2><p>Choose which workspace notices you want enabled.</p>
 {([["securityAlerts","Security alerts","Important account and security notices."],["usageAlerts","Usage alerts","Notices related to request and usage limits."],["productUpdates","Product updates","Optional feature and release announcements."]] as const).map(([key,title,desc])=><label className="toggle" key={key}><span><strong>{title}</strong><small>{desc}</small></span><input type="checkbox" checked={settings.notifications[key]} onChange={e=>updateNotification(key,e.target.checked)}/></label>)}
 </section>
 <section className="section"><h2>Founder ownership</h2><p>Establish the initial Spark AI workspace owner using your signed-in, verified Firebase identity. The server checks the verified email claim and allows only the designated founder account. This action does not activate chat or agent execution.</p><div className="locked">Email verification required · Single-founder claim · Server-side identity validation · Audited ownership event</div>{founderError&&<div className="error" role="alert" style={{marginTop:12}}>{founderError}</div>}<div className="actions"><button className="save" onClick={()=>void claimFounder()} disabled={founderBusy||!user?.emailVerified}>{founderBusy?"Verifying identity…":"Establish Founder ownership"}</button>{founderNotice&&<span className="status" role="status">{founderNotice}</span>}{!user?.emailVerified&&<span className="muted">Verify your Firebase email before continuing.</span>}</div></section>
 <section className="section"><h2>Security and billing safeguards</h2><p>These are enforced by the application and cannot be weakened from workspace settings.</p><div className="locked">Free-model-only policy remains active. Paid models and paid fallbacks are blocked. Agent execution, external actions and live chat activation remain disabled until separately approved and implemented.</div></section>
 <section className="section"><h2>Appearance and account</h2><p>The approved charcoal, gold and violet visual system is currently locked. Account authentication continues to be managed through your signed-in Firebase session.</p><div className="locked">Appearance theme: Dark · Authentication: Firebase · Workspace data: isolated Spark AI Supabase project.</div></section>
 <div className="actions"><button className="save" onClick={()=>void save()} disabled={saving||!settings.workspace_name.trim()}>{saving?"Saving…":"Save settings"}</button>{notice&&<span className="status" role="status">{notice}</span>}</div>
 </>}
 </div>
}
