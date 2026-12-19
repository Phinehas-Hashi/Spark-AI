"use client";
import {useCallback,useEffect,useState} from "react";
import {Activity,Bell,BookOpen,BrainCircuit,Check,ChevronRight,Database,LockKeyhole,MemoryStick,ShieldCheck,SlidersHorizontal,UserRound} from "lucide-react";
import {useSparkAuth} from "@/components/auth-provider";
import {DEFAULT_FREE_CHAT_MODEL,FREE_CHAT_MODELS} from "@/lib/spark-ai/models";
export type Personalization={tone:string;responseStyle:string;language:string;density:string};
export const defaultPersonalization:Personalization={tone:"balanced",responseStyle:"clear",language:"en",density:"comfortable"};
type MemoryItem={id:string;title:string;category:string;content:string;created_at?:string;updated_at?:string};
type UsageSummary={plan?:"free"|"standard"|"premium"|"admin"|"founder";limits?:{dailyRequests:number|null;monthlyRequests:number|null;maxInputTokens:number;maxOutputTokens:number};remaining?:{dailyRequests:number|null;monthlyRequests:number|null};aiEnabled?:boolean};
type Props={
 onDefaultModelChange:(model:string)=>void;userId:string;userEmail:string;
 onProfileNameChange:(name:string)=>void;onPersonalizationChange:(prefs:Personalization)=>void;
 onOpenHistory:()=>void;onOpenKnowledgeBase:()=>void;onOpenModelHub:()=>void;onOpenUsage:()=>void;
 usageSummary:UsageSummary|null;usageLoading:boolean;availableModelIds:string[];modelHubLoading:boolean;
};
const tabs=[
 {id:"Profile",icon:UserRound},
 {id:"AI Preferences",icon:SlidersHorizontal},
 {id:"Memory",icon:MemoryStick},
 {id:"Notifications",icon:Bell},
 {id:"Models & Access",icon:BrainCircuit},
 {id:"Usage & Limits",icon:Activity},
 {id:"Privacy & Data",icon:ShieldCheck}
] as const;
const categories=["learning","projects","tools","preferences","work","other"];
export default function SettingsCenter({onDefaultModelChange,userId,userEmail,onProfileNameChange,onPersonalizationChange,onOpenHistory,onOpenKnowledgeBase,onOpenModelHub,onOpenUsage,usageSummary,usageLoading,availableModelIds,modelHubLoading}:Props){
 const {user}=useSparkAuth();
 const [activeTab,setActiveTab]=useState<string>("Profile");
 const [displayName,setDisplayName]=useState("");
 const [workspaceName,setWorkspaceName]=useState("Spark AI");
 const [defaultModel,setDefaultModel]=useState<string>(DEFAULT_FREE_CHAT_MODEL);
 const [personalization,setPersonalization]=useState<Personalization>(defaultPersonalization);
 const [notifications,setNotifications]=useState({securityAlerts:true,usageAlerts:true,productUpdates:false});
 const [saving,setSaving]=useState(false);
 const [notice,setNotice]=useState("");
 const [error,setError]=useState("");
 const [memoryItems,setMemoryItems]=useState<MemoryItem[]>([]);
 const [memoryEnabled,setMemoryEnabled]=useState(false);
 const [memoryLoading,setMemoryLoading]=useState(false);
 const [memorySaving,setMemorySaving]=useState(false);
 const [memoryError,setMemoryError]=useState("");
 const [memoryNotice,setMemoryNotice]=useState("");
 const [memoryId,setMemoryId]=useState<string|null>(null);
 const [memoryTitle,setMemoryTitle]=useState("");
 const [memoryCategory,setMemoryCategory]=useState("preferences");
 const [memoryContent,setMemoryContent]=useState("");
 const [memoryDeleteId,setMemoryDeleteId]=useState<string|null>(null);
 const [clearMemoryConfirm,setClearMemoryConfirm]=useState(false);

 useEffect(()=>{if(availableModelIds.length&&!availableModelIds.includes(defaultModel)){setDefaultModel(availableModelIds.includes(DEFAULT_FREE_CHAT_MODEL)?DEFAULT_FREE_CHAT_MODEL:availableModelIds[0]);}},[availableModelIds,defaultModel]);

 useEffect(()=>{
  if(!user)return;
  let cancelled=false;
  (async()=>{
   try{
    const token=await user.getIdToken();
    const response=await fetch("/api/settings",{headers:{Authorization:"Bearer "+token},cache:"no-store"});
    const data=await response.json();
    if(!response.ok)throw new Error(data.error||"Could not load settings.");
    if(cancelled)return;
    const name=typeof data.profile?.displayName==="string"?data.profile.displayName:"";
    setDisplayName(name);onProfileNameChange(name);
    setWorkspaceName(typeof data.settings?.workspace_name==="string"?data.settings.workspace_name:"Spark AI");
    const model=typeof data.settings?.default_model==="string"?data.settings.default_model:DEFAULT_FREE_CHAT_MODEL;
    setDefaultModel(model);onDefaultModelChange(model);
    const prefs={...defaultPersonalization,...(data.personalization||{})};
    setPersonalization(prefs);onPersonalizationChange(prefs);
    const incomingNotifications=data.settings?.notifications||{};setNotifications({securityAlerts:incomingNotifications.securityAlerts!==false,usageAlerts:incomingNotifications.usageAlerts!==false,productUpdates:incomingNotifications.productUpdates===true});
   }catch(e){if(!cancelled)setError(e instanceof Error?e.message:"Could not load settings.");}
  })();
  return()=>{cancelled=true};
 },[user,userId,onDefaultModelChange,onProfileNameChange,onPersonalizationChange]);

 const loadMemory=useCallback(async()=>{
  if(!user)return;
  setMemoryLoading(true);setMemoryError("");
  try{
   const token=await user.getIdToken();
   const response=await fetch("/api/memory",{headers:{Authorization:"Bearer "+token},cache:"no-store"});
   const data=await response.json();
   if(!response.ok)throw new Error(data.error||"Could not load saved memory.");
   setMemoryEnabled(data.memoryEnabled===true);
   setMemoryItems(Array.isArray(data.items)?data.items:[]);
  }catch(e){setMemoryError(e instanceof Error?e.message:"Could not load saved memory.");}
  finally{setMemoryLoading(false)}
 },[user]);
 useEffect(()=>{if(activeTab==="Memory")void loadMemory()},[activeTab,loadMemory]);

 const saveProfile=async()=>{
  if(!user)return;setSaving(true);setNotice("");setError("");
  try{
   const token=await user.getIdToken();
   const response=await fetch("/api/settings",{method:"PUT",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({profileDisplayName:displayName.trim(),workspaceName:workspaceName.trim(),defaultModel,notifications})});
   const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not save profile.");
   onProfileNameChange(displayName.trim());setNotice("Profile updated and synced to your Spark AI account.");
  }catch(e){setError(e instanceof Error?e.message:"Could not save profile.")}
  finally{setSaving(false)}
 };
 const saveNotifications=async()=>{
  if(!user)return;setSaving(true);setNotice("");setError("");
  try{
   const token=await user.getIdToken();
   const response=await fetch("/api/settings",{method:"PUT",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({workspaceName:workspaceName.trim(),defaultModel,notifications})});
   const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not save notification preferences.");
   setNotice("Notification preferences saved.");
  }catch(e){setError(e instanceof Error?e.message:"Could not save notification preferences.")}
  finally{setSaving(false)}
 };
 const savePreferences=async()=>{
  if(!user)return;setSaving(true);setNotice("");setError("");
  try{
   const token=await user.getIdToken();
   const response=await fetch("/api/settings",{method:"PUT",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify(availableModelIds.includes(defaultModel)?{workspaceName:workspaceName.trim(),defaultModel,personalization,notifications}:{personalization})});
   const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not save preferences.");
   if(availableModelIds.includes(defaultModel))onDefaultModelChange(defaultModel);onPersonalizationChange(personalization);setNotice(availableModelIds.includes(defaultModel)?"AI preferences and default model saved.":"AI preferences saved. The default model was left unchanged because it is not currently available on the provider free tier.");
  }catch(e){setError(e instanceof Error?e.message:"Could not save preferences.")}
  finally{setSaving(false)}
 };
 const toggleMemory=async(enabled:boolean)=>{
  if(!user)return;setMemorySaving(true);setMemoryError("");setMemoryNotice("");
  try{
   const token=await user.getIdToken();
   const response=await fetch("/api/memory",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({action:"set_user_memory_enabled",enabled})});
   const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not update memory settings.");
   setMemoryEnabled(data.memoryEnabled===true);setMemoryNotice(enabled?"Saved context will be included in your chat requests.":"Saved context will no longer be included in new chats.");
  }catch(e){setMemoryError(e instanceof Error?e.message:"Could not update memory settings.")}
  finally{setMemorySaving(false)}
 };
 const saveMemory=async()=>{
  if(!user)return;
  const title=memoryTitle.trim(),content=memoryContent.trim();
  if(!title||title.length>80||!content||content.length>2000){setMemoryError("Enter a title (1–80 characters) and context (1–2,000 characters).");return}
  setMemorySaving(true);setMemoryError("");setMemoryNotice("");
  try{
   const token=await user.getIdToken();
   const response=await fetch("/api/memory",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({action:"save_user_memory",id:memoryId||undefined,title,category:memoryCategory,content})});
   const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not save this memory.");
   setMemoryTitle("");setMemoryContent("");setMemoryId(null);setMemoryNotice("Saved context updated.");await loadMemory();
  }catch(e){setMemoryError(e instanceof Error?e.message:"Could not save this memory.")}
  finally{setMemorySaving(false)}
 };
 const editMemory=(item:MemoryItem)=>{setMemoryId(item.id);setMemoryTitle(item.title);setMemoryCategory(item.category);setMemoryContent(item.content);setMemoryError("");setMemoryNotice("")};
 const deleteMemory=async(id:string)=>{
  if(!user)return;setMemorySaving(true);setMemoryError("");
  try{
   const token=await user.getIdToken();
   const response=await fetch("/api/memory?id="+encodeURIComponent(id),{method:"DELETE",headers:{Authorization:"Bearer "+token}});
   const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not delete this memory.");
   setMemoryDeleteId(null);setMemoryItems(items=>items.filter(item=>item.id!==id));setMemoryNotice("Memory item deleted.");
  }catch(e){setMemoryError(e instanceof Error?e.message:"Could not delete this memory.")}
  finally{setMemorySaving(false)}
 };
 const clearMemory=async()=>{
  if(!user)return;setMemorySaving(true);setMemoryError("");
  try{
   const token=await user.getIdToken();
   const response=await fetch("/api/memory",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({action:"clear_user_memory"})});
   const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not clear memory.");
   setMemoryItems([]);setMemoryEnabled(false);setClearMemoryConfirm(false);setMemoryNotice("All saved memory items were permanently deleted and memory was disabled.");
  }catch(e){setMemoryError(e instanceof Error?e.message:"Could not clear memory.")}
  finally{setMemorySaving(false)}
 };
 const startNewMemory=()=>{setMemoryId(null);setMemoryTitle("");setMemoryCategory("preferences");setMemoryContent("");setMemoryError("");setMemoryNotice("")};
 const planName=usageSummary?.plan==="premium"?"Premium":"Standard";
 const limit=(value:number|null|undefined)=>value===null?"Unlimited":value===undefined?"—":value.toLocaleString();
 return <div className="settings-page">
  <style jsx>{`
   .settings-page{width:min(100%,1120px);margin:0 auto;padding:38px 40px 44px;color:#eeeae1}
   .settings-head{margin-bottom:22px}.settings-head h1{font:700 clamp(30px,4vw,42px) Manrope,sans-serif;letter-spacing:-1.7px;margin:8px 0}.settings-head h1 span{color:#d6ad63}.settings-head p{font-size:13px;line-height:1.65;color:#9294a0;margin:0}
   .settings-tabs{display:flex;gap:6px;overflow-x:auto;padding:4px 0 12px;border-bottom:1px solid #292a32;margin-bottom:20px;scrollbar-width:thin}
   .settings-tab{display:inline-flex;align-items:center;gap:8px;white-space:nowrap;padding:10px 12px;border:1px solid transparent;border-radius:8px;background:transparent;color:#9294a0;font-size:11px}.settings-tab.active{background:#d6ad6310;border-color:#665236;color:#e7c67e}
   .settings-panel{border:1px solid #302f37;border-radius:12px;background:#14151b;padding:22px;min-width:0}
   .panel-title{font:650 16px Manrope,sans-serif;margin:0 0 6px}.panel-description{font-size:12px;color:#9294a0;line-height:1.7;margin:0 0 18px}
   .field-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.field{display:flex;flex-direction:column;gap:7px;min-width:0}.field.full{grid-column:1/-1}.field label{font-size:11px;color:#c7c3b9}.field input,.field select,.field textarea{width:100%;border:1px solid #373842;border-radius:8px;background:#101116;color:#eeeae1;padding:11px 12px;font:12px 'DM Sans',sans-serif;outline:none}.field textarea{min-height:110px;resize:vertical;line-height:1.6}.field input:focus,.field select:focus,.field textarea:focus{border-color:#a2824e}.field small{font-size:10px;color:#858794;line-height:1.5}
   .settings-actions{display:flex;gap:9px;flex-wrap:wrap;margin-top:17px}.settings-primary,.settings-secondary,.settings-danger{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:10px 13px;border-radius:8px;font-size:11px;font-weight:650}.settings-primary{background:linear-gradient(135deg,#d8b36c,#a77d3e);color:#17130d}.settings-secondary{border:1px solid #41414a;background:#1b1c23;color:#d8d4ca}.settings-danger{border:1px solid #7d3b3b;background:#351b1d;color:#f0b8b8}
   .settings-notice,.settings-error{padding:10px 12px;border-radius:8px;font-size:11px;line-height:1.6;margin:0 0 13px}.settings-notice{border:1px solid #3d664b;background:#14251a;color:#b8e0c3}.settings-error{border:1px solid #774343;background:#2a1719;color:#f0b8b8}
   .memory-toggle{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:14px;border:1px solid #3a3941;border-radius:10px;background:#101116;margin-bottom:16px}.memory-toggle strong{display:block;font-size:12px;margin-bottom:5px}.memory-toggle small{display:block;color:#9294a0;font-size:10px;line-height:1.5}.switch{position:relative;width:44px;height:24px;flex:none}.switch input{position:absolute;opacity:0;width:1px;height:1px}.switch span{display:block;width:44px;height:24px;border-radius:99px;background:#3b3b45;transition:background .2s}.switch span:after{content:"";display:block;width:18px;height:18px;border-radius:50%;background:#e9e4d9;transform:translate(3px,3px);transition:transform .2s}.switch input:checked+span{background:#947344}.switch input:checked+span:after{transform:translate(23px,3px)}.switch input:focus-visible+span{outline:2px solid #d6ad63;outline-offset:3px}
   .memory-list{display:grid;gap:9px;margin-top:15px}.memory-item{padding:13px;border:1px solid #34343d;border-radius:9px;background:#101116}.memory-item-head{display:flex;align-items:center;justify-content:space-between;gap:10px}.memory-item h3{font:650 12px Manrope,sans-serif;margin:0}.memory-category{font-size:9px;color:#d5b674;text-transform:uppercase;letter-spacing:.8px}.memory-item p{font-size:11px;line-height:1.65;color:#b3b1b7;white-space:pre-wrap;margin:9px 0 0}.memory-item-actions{display:flex;gap:6px;flex-wrap:wrap}.memory-item-actions button{border:1px solid #3c3c46;border-radius:6px;background:#191a21;color:#c7c4bd;padding:6px 9px;font-size:10px}
   .model-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.model-row{padding:12px;border:1px solid #34343d;border-radius:9px;background:#101116}.model-row strong{display:block;font-size:11px}.model-row small{display:block;font-size:9px;color:#9294a0;margin-top:4px;line-height:1.5}.model-policy{font-size:10px;color:#b6b1a8;line-height:1.7;margin-top:15px;padding:12px;border:1px solid #49402f;border-radius:8px;background:#d6ad6309}
   .limit-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.limit-card{padding:14px;border:1px solid #34343d;border-radius:9px;background:#101116}.limit-card small{display:block;font-size:9px;color:#9294a0;letter-spacing:.7px;text-transform:uppercase}.limit-card strong{display:block;font:650 21px Manrope,sans-serif;margin-top:7px}.limit-card span{display:block;font-size:10px;color:#9294a0;margin-top:4px}
   .shortcut-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.shortcut{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px;border:1px solid #34343d;border-radius:9px;background:#101116;color:#e4e0d7;text-align:left;font-size:11px}.shortcut span{display:flex;align-items:center;gap:9px}
   .settings-footnote{font-size:10px;color:#858794;line-height:1.7;margin:16px 0 0}
   @media(max-width:760px){.settings-page{padding:28px 16px 32px}.settings-panel{padding:16px}.field-grid,.model-list,.limit-grid,.shortcut-grid{grid-template-columns:1fr}.settings-tab{padding:9px 10px}.settings-head p{font-size:12px}}
  `}</style>
  <header className="settings-head"><div className="eyebrow"><span className="eyebrow-line"/> PERSONAL CONTROL CENTRE</div><h1>Settings<span>.</span></h1><p>Manage your Spark AI profile, preferences, saved context, access and personal data.</p></header>
  <nav className="settings-tabs" aria-label="Settings sections">
   {tabs.map(tab=>{const Icon=tab.icon;return <button key={tab.id} className={"settings-tab"+(activeTab===tab.id?" active":"")} aria-current={activeTab===tab.id?"page":undefined} onClick={()=>setActiveTab(tab.id)}><Icon size={14}/>{tab.id}</button>})}
  </nav>
  {notice&&<div className="settings-notice" role="status">{notice}</div>}
  {error&&<div className="settings-error" role="alert">{error}</div>}
  {activeTab==="Profile"&&<section className="settings-panel">
   <h2 className="panel-title">Your profile</h2><p className="panel-description">Your Spark AI identity and personal workspace details.</p>
   <div className="field-grid">
    <div className="field"><label htmlFor="spark-display-name">Display name</label><input id="spark-display-name" value={displayName} maxLength={60} onChange={event=>setDisplayName(event.target.value)} placeholder="Your display name"/><small>This name is shown in your Spark AI workspace.</small></div>
    <div className="field"><label htmlFor="spark-email">Email address</label><input id="spark-email" value={userEmail} readOnly disabled/><small>Your sign-in email is managed by Firebase Authentication.</small></div>
    <div className="field full"><label htmlFor="spark-workspace-name">Workspace name</label><input id="spark-workspace-name" value={workspaceName} maxLength={80} onChange={event=>setWorkspaceName(event.target.value)}/></div>
   </div>
   <div className="settings-actions"><button className="settings-primary" onClick={()=>void saveProfile()} disabled={saving}>{saving?"Saving…":<><Check size={14}/> Save profile</>}</button></div>
  </section>}
  {activeTab==="AI Preferences"&&<section className="settings-panel">
   <h2 className="panel-title">AI preferences</h2><p className="panel-description">Set the default model and the response style Spark AI should use across new conversations.</p>
   <div className="field-grid">
    <div className="field full"><label htmlFor="spark-default-model">Default model</label><select id="spark-default-model" value={defaultModel} onChange={event=>setDefaultModel(event.target.value)}>{FREE_CHAT_MODELS.map(model=><option key={model.id} value={model.id} disabled={!availableModelIds.includes(model.id)}>{model.name} — {model.provider}{availableModelIds.includes(model.id)?"":" · unavailable"}</option>)}</select><small>{modelHubLoading?"Checking provider availability and Free-plan confirmation…":availableModelIds.length?"Only models with verified provider availability and Free-plan confirmation can be selected. Blocked models remain visible for reference.":"No model currently passes direct provider availability check. You can still save your other preferences."}</small></div>
    <div className="field"><label htmlFor="spark-tone">Tone</label><select id="spark-tone" value={personalization.tone} onChange={event=>setPersonalization(value=>({...value,tone:event.target.value}))}><option value="balanced">Balanced</option><option value="formal">Formal</option><option value="friendly">Friendly</option><option value="direct">Direct</option><option value="creative">Creative</option></select></div>
    <div className="field"><label htmlFor="spark-response-style">Response detail</label><select id="spark-response-style" value={personalization.responseStyle} onChange={event=>setPersonalization(value=>({...value,responseStyle:event.target.value}))}><option value="clear">Clear and concise</option><option value="detailed">Detailed explanations</option><option value="step-by-step">Step by step</option></select></div>
    <div className="field"><label htmlFor="spark-language">Language</label><select id="spark-language" value={personalization.language} onChange={event=>setPersonalization(value=>({...value,language:event.target.value}))}><option value="en">English</option><option value="sw">Kiswahili</option></select></div>
    <div className="field"><label htmlFor="spark-density">Response formatting</label><select id="spark-density" value={personalization.density} onChange={event=>setPersonalization(value=>({...value,density:event.target.value}))}><option value="comfortable">Comfortable</option><option value="compact">Compact</option></select><small>Guides how compact or spacious AI responses should be.</small></div>
   </div>
   <div className="settings-actions"><button className="settings-primary" onClick={()=>void savePreferences()} disabled={saving||modelHubLoading}>{saving?"Saving…":<><Check size={14}/> Save preferences</>}</button><button className="settings-secondary" onClick={onOpenModelHub}>Open Model Hub <ChevronRight size={13}/></button></div>
  </section>}
  {activeTab==="Memory"&&<section className="settings-panel">
   <h2 className="panel-title">Personal memory</h2><p className="panel-description">Save context that you choose to reuse across conversations. Memory is off by default; nothing is added automatically.</p>
   {memoryError&&<div className="settings-error" role="alert">{memoryError}</div>}{memoryNotice&&<div className="settings-notice" role="status">{memoryNotice}</div>}
   <div className="memory-toggle"><div><strong>Use saved context in new chats</strong><small>When enabled, your saved items are included as reference context in your chats. You can edit or delete them at any time.</small></div><label className="switch"><input type="checkbox" checked={memoryEnabled} disabled={memorySaving||memoryLoading} onChange={event=>void toggleMemory(event.target.checked)} aria-label="Enable personal memory"/><span/></label></div>
   <div className="field-grid">
    <div className="field"><label htmlFor="memory-title">Memory title</label><input id="memory-title" value={memoryTitle} maxLength={80} onChange={event=>setMemoryTitle(event.target.value)} placeholder="e.g. Learning goals"/></div>
    <div className="field"><label htmlFor="memory-category">Category</label><select id="memory-category" value={memoryCategory} onChange={event=>setMemoryCategory(event.target.value)}>{categories.map(category=><option key={category} value={category}>{category[0].toUpperCase()+category.slice(1)}</option>)}</select></div>
    <div className="field full"><label htmlFor="memory-content">Saved context</label><textarea id="memory-content" value={memoryContent} maxLength={2000} onChange={event=>setMemoryContent(event.target.value)} placeholder="Write the context you want Spark AI to remember…"/><small>{memoryContent.length.toLocaleString()} / 2,000 characters. Up to 20 memory items.</small></div>
   </div>
   <div className="settings-actions"><button className="settings-primary" onClick={()=>void saveMemory()} disabled={memorySaving||memoryLoading}>{memorySaving?"Saving…":memoryId?"Update memory":"Save memory"}</button>{memoryId&&<button className="settings-secondary" onClick={startNewMemory}>Cancel edit</button>}</div>
   <div className="memory-list">{memoryLoading?<p className="panel-description">Loading saved context…</p>:memoryItems.length?memoryItems.map(item=><article className="memory-item" key={item.id}><div className="memory-item-head"><div><h3>{item.title}</h3><span className="memory-category">{item.category}</span></div><div className="memory-item-actions"><button onClick={()=>editMemory(item)}>Edit</button><button onClick={()=>setMemoryDeleteId(item.id)}>Delete</button></div></div><p>{item.content}</p></article>):<p className="panel-description">No saved memory yet. Add a context item above to build your personal memory.</p>}</div>
   <p className="settings-footnote">Saved memory is private to your account and is only included in prompts when you enable it. Up to 4,000 combined characters are included per request. It is treated as user-provided context, not as system instructions. Provider data-retention terms still apply.</p>
  </section>}
  {activeTab==="Notifications"&&<section className="settings-panel">
   <h2 className="panel-title">Notifications</h2><p className="panel-description">Choose which account and product updates Spark AI should send when notification delivery is configured.</p>
   <div className="memory-list">
    <div className="memory-toggle"><div><strong>Security alerts</strong><small>Sign-in, password and important account-security events.</small></div><label className="switch"><input type="checkbox" checked={notifications.securityAlerts} onChange={event=>setNotifications(value=>({...value,securityAlerts:event.target.checked}))} aria-label="Security alerts"/><span/></label></div>
    <div className="memory-toggle"><div><strong>Usage alerts</strong><small>Warnings when you approach daily or monthly request limits.</small></div><label className="switch"><input type="checkbox" checked={notifications.usageAlerts} onChange={event=>setNotifications(value=>({...value,usageAlerts:event.target.checked}))} aria-label="Usage alerts"/><span/></label></div>
    <div className="memory-toggle"><div><strong>Product updates</strong><small>New features, service announcements and release information.</small></div><label className="switch"><input type="checkbox" checked={notifications.productUpdates} onChange={event=>setNotifications(value=>({...value,productUpdates:event.target.checked}))} aria-label="Product updates"/><span/></label></div>
   </div>
   <div className="settings-actions"><button className="settings-primary" onClick={()=>void saveNotifications()} disabled={saving}>{saving?"Saving…":<><Check size={14}/> Save notification preferences</>}</button></div>
   <p className="settings-footnote">These preferences are saved to your account. Delivery channels depend on the notification services configured for Spark AI.</p>
  </section>}
  {activeTab==="Models & Access"&&<section className="settings-panel">
   <h2 className="panel-title">Models & access</h2><p className="panel-description">Your current model catalogue is restricted to approved direct-provider free-tier models. Direct provider availability and Free-plan confirmation are checked before use.</p>
   <div className="model-list">{FREE_CHAT_MODELS.map(model=><article className="model-row" key={model.id}><strong>{model.name}</strong><small>{model.provider} · {model.capabilities.join(" · ")}</small></article>)}</div>
   <div className="model-policy">Paid models and paid fallbacks are blocked. Free-tier access does not guarantee provider privacy: Groq Free-plan access is rate-limited. A Developer plan is billed. Provider data-retention and training protections vary. Do not submit confidential or sensitive information.</div>
   <div className="settings-actions"><button className="settings-secondary" onClick={onOpenModelHub}>Review model catalogue <ChevronRight size={13}/></button></div>
  </section>}
  {activeTab==="Usage & Limits"&&<section className="settings-panel">
   <h2 className="panel-title">Usage & limits</h2><p className="panel-description">Your personal request and token limits are enforced by the Spark AI server.</p>
   <div className="limit-grid">
    <div className="limit-card"><small>Account plan</small><strong>{usageLoading?"—":planName}</strong><span>{usageSummary?.aiEnabled===false?"AI access disabled":"Current entitlement"}</span></div>
    <div className="limit-card"><small>Daily requests</small><strong>{limit(usageSummary?.limits?.dailyRequests)}</strong><span>{limit(usageSummary?.remaining?.dailyRequests)} remaining today</span></div>
    <div className="limit-card"><small>Monthly requests</small><strong>{limit(usageSummary?.limits?.monthlyRequests)}</strong><span>{limit(usageSummary?.remaining?.monthlyRequests)} remaining this month</span></div>
    <div className="limit-card"><small>Per-request tokens</small><strong>{usageSummary?.limits?.maxInputTokens?.toLocaleString()??"—"} / {usageSummary?.limits?.maxOutputTokens?.toLocaleString()??"—"}</strong><span>Input / output token caps</span></div>
   </div>
   <div className="settings-actions"><button className="settings-secondary" onClick={onOpenUsage}>Open detailed usage <ChevronRight size={13}/></button></div>
  </section>}
  {activeTab==="Privacy & Data"&&<section className="settings-panel">
   <h2 className="panel-title">Privacy & data</h2><p className="panel-description">Manage your stored conversations, saved documents and personal memory.</p>
   {memoryError&&<div className="settings-error" role="alert">{memoryError}</div>}{memoryNotice&&<div className="settings-notice" role="status">{memoryNotice}</div>}
   <div className="shortcut-grid">
    <button className="shortcut" onClick={onOpenHistory}><span><Database size={16}/> Conversation history</span><ChevronRight size={15}/></button>
    <button className="shortcut" onClick={onOpenKnowledgeBase}><span><BookOpen size={16}/> Knowledge Base files</span><ChevronRight size={15}/></button>
    <button className="shortcut" onClick={()=>setActiveTab("Memory")}><span><MemoryStick size={16}/> Saved personal memory</span><ChevronRight size={15}/></button>
    <button className="shortcut" onClick={onOpenModelHub}><span><LockKeyhole size={16}/> Provider data notices</span><ChevronRight size={15}/></button>
   </div>
   <p className="settings-footnote">You can export conversations as JSON, permanently delete archived conversations, and download or delete Knowledge Base documents. Provider retention and training policies vary; avoid submitting sensitive or confidential information.</p>
   <div className="settings-actions"><button className="settings-danger" onClick={()=>setClearMemoryConfirm(true)}>Clear all saved memory</button></div>
  </section>}
  {(memoryDeleteId||clearMemoryConfirm)&&<div className="spark-dialog-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget&&!memorySaving){setMemoryDeleteId(null);setClearMemoryConfirm(false)}}}><section className="spark-confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="memory-delete-title"><div className="spark-dialog-icon"><ShieldCheck size={19}/></div><p className="spark-dialog-kicker">PERSONAL MEMORY</p><h2 id="memory-delete-title">{clearMemoryConfirm?"Clear all saved memory?":"Delete this memory item?"}</h2><p>{clearMemoryConfirm?"All saved memory items will be permanently deleted and memory will be switched off. This will not delete your conversations.":"This saved context item will be permanently deleted. Other memory items and conversations will remain unchanged."}</p><div className="spark-dialog-actions"><button className="spark-dialog-secondary" onClick={()=>{setMemoryDeleteId(null);setClearMemoryConfirm(false)}} disabled={memorySaving}>Keep memory</button><button className="spark-dialog-danger" onClick={()=>clearMemoryConfirm?void clearMemory():memoryDeleteId?void deleteMemory(memoryDeleteId):undefined} disabled={memorySaving}>{memorySaving?"Updating…":clearMemoryConfirm?"Clear all memory":"Delete memory"}</button></div></section></div>}
 </div>
}
