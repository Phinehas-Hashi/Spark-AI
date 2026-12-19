"use client";
import {useCallback,useEffect,useState} from "react";
import {useSparkAuth} from "@/components/auth-provider";
import {Flag,RefreshCw,ShieldAlert,ChevronDown,FileText,Clock3} from "lucide-react";
type Report={id:string;reporter_uid:string;category:string;source_type:string;source_label?:string|null;reported_excerpt?:string|null;description:string;status:string;created_at:string;updated_at:string;member?:{email:string;display_name?:string;role:string}|null};
type Event={id:string;actor_role:string;event_type:string;from_status?:string|null;to_status?:string|null;note?:string|null;created_at:string};
const statuses=["submitted","in_review","escalated_to_founder","resolved","dismissed"];
const label=(s:string)=>s.replaceAll("_"," ");
export default function AdminModeration(){
 const {user}=useSparkAuth();const [reports,setReports]=useState<Report[]>([]),[selected,setSelected]=useState<Report|null>(null),[events,setEvents]=useState<Event[]>([]),[filter,setFilter]=useState("submitted"),[note,setNote]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const request=useCallback(async(path:string,body?:Record<string,unknown>)=>{if(!user)throw new Error("Sign in to continue.");const token=await user.getIdToken(),r=await fetch("/api/admin/moderation"+path,{method:body?"POST":"GET",headers:{Authorization:"Bearer "+token,...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{}),cache:"no-store"}),d=await r.json();if(!r.ok)throw new Error(d.error||"Moderation request failed.");return d},[user]);
 const load=useCallback(async()=>{setBusy(true);setError("");try{const d=await request("?status="+encodeURIComponent(filter));setReports(d.reports||[])}catch(e){setError(e instanceof Error?e.message:"Could not load moderation reports.")}finally{setBusy(false)}},[request,filter]);
 useEffect(()=>{void load()},[load]);
 const open=async(item:Report)=>{setBusy(true);setError("");try{const d=await request("?reportId="+encodeURIComponent(item.id));setSelected(d.report);setEvents(d.events||[]);setNote("")}catch(e){setError(e instanceof Error?e.message:"Could not open report.")}finally{setBusy(false)}};
 const act=async(action:string,status?:string)=>{if(!selected||!note.trim()||(action==="update_moderation_report"&&note.trim().length<5))return;setBusy(true);setError("");setNotice("");try{const d=await request("",{action,reportId:selected.id,status,note});if(d.report)setSelected({...selected,...d.report});setNote("");await load();if(action==="update_moderation_report")await open({...selected,...(d.report||{})});else await open(selected);setNotice("Moderation record updated.")}catch(e){setError(e instanceof Error?e.message:"Could not update moderation report.")}finally{setBusy(false)}};
 return <div className="am-root">
  <style jsx>{`
   .am-root{display:grid;gap:20px;color:#e9e6df;font-family:Manrope,Arial,sans-serif;min-width:0}
   .am-head{display:flex;align-items:flex-start;justify-content:space-between;gap:18px}
   .am-kicker{display:flex;align-items:center;gap:9px;color:#d6ad63;font-size:10px;font-weight:700;letter-spacing:2px}
   .am-head h2{margin:10px 0 5px;color:#f1efe9;font-size:25px;font-weight:700;letter-spacing:-.8px}
   .am-intro{max-width:680px;margin:0;color:#9294a0;font-size:12px;line-height:1.7}
   .am-refresh{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:39px;padding:0 12px;border:1px solid #55452d;border-radius:9px;background:#d6ad630d;color:#e3c27f;font-size:11px;font-weight:650;transition:background .18s,border-color .18s}
   .am-refresh:hover{background:#d6ad631a;border-color:#947344}.am-refresh:disabled{opacity:.55;cursor:wait}
   .am-alert{padding:12px 14px;border-radius:9px;font-size:12px;line-height:1.6}.am-error{border:1px solid #75474b;background:#29191b;color:#efb6b6}.am-notice{border:1px solid #59472a;background:#d6ad6310;color:#e7c98f}
   .am-toolbar{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:13px;border:1px solid #2d2d35;border-radius:11px;background:#121319}
   .am-filter-label{color:#858894;font-size:10px;font-weight:700;letter-spacing:1px;text-transform:uppercase}
   .am-select-wrap{position:relative;min-width:190px}
   .am-select{width:100%;height:39px;appearance:none;-webkit-appearance:none;border:1px solid #393943;border-radius:8px;background:#171820;color:#e9e6df;padding:0 38px 0 12px;font:500 12px Manrope,Arial,sans-serif;outline:none}
   .am-select:focus{border-color:#a2824e;box-shadow:0 0 0 3px #d6ad6312}
   .am-select option{background:#171820;color:#e9e6df}
   .am-chevron{position:absolute;right:12px;top:50%;transform:translateY(-50%);color:#c6a66b;pointer-events:none}
   .am-count{margin-left:auto;color:#a6a6af;font-size:11px}.am-count strong{color:#f0d398;font-weight:700}
   .am-columns{display:grid;grid-template-columns:minmax(260px,.82fr) minmax(0,1.18fr);gap:14px;align-items:stretch}
   .am-panel{min-width:0;border:1px solid #2d2d35;border-radius:12px;background:linear-gradient(145deg,#17181e,#111218);padding:15px}
   .am-panel-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}
   .am-panel-title{margin:0;color:#e9e6df;font-size:13px;font-weight:700}
   .am-panel-sub{margin:4px 0 0;color:#777b88;font-size:10px;line-height:1.5}
   .am-queue{display:grid;gap:8px;max-height:620px;overflow:auto;padding-right:3px;scrollbar-width:thin;scrollbar-color:#655034 transparent}
   .am-queue-item{width:100%;display:block;text-align:left;border:1px solid #303039;border-radius:9px;background:#101116;padding:12px;transition:border-color .16s,background .16s}
   .am-queue-item:hover{border-color:#655337;background:#19191c}
   .am-queue-item.is-selected{border-color:#947344;background:#d6ad6310;box-shadow:inset 2px 0 #d6ad63}
   .am-item-top{display:flex;align-items:center;justify-content:space-between;gap:8px}
   .am-item-category{color:#f0ece4;font-size:12px;font-weight:700;text-transform:capitalize}
   .am-status{display:inline-flex;align-items:center;max-width:100%;border:1px solid #57482f;border-radius:30px;padding:4px 8px;color:#d9bd83;font-size:9px;line-height:1.3;text-transform:capitalize;white-space:nowrap}
   .am-item-meta{margin-top:7px;color:#858894;font-size:10px;line-height:1.5;overflow-wrap:anywhere}
   .am-item-description{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;margin:8px 0 0;color:#b8b8c0;font-size:11px;line-height:1.6;overflow-wrap:anywhere}
   .am-empty{display:grid;justify-items:center;gap:9px;padding:35px 16px;text-align:center;color:#858894;font-size:11px;line-height:1.6}
   .am-empty-icon{display:grid;place-items:center;width:39px;height:39px;border:1px solid #55452d;border-radius:12px;background:#d6ad6310;color:#d6ad63}
   .am-detail{min-height:380px}
   .am-detail-top{display:flex;align-items:center;justify-content:space-between;gap:12px;padding-bottom:13px;border-bottom:1px solid #292a32}
   .am-detail-title{margin:0;color:#f0ece4;font-size:14px;font-weight:700}
   .am-meta-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:14px}
   .am-meta-cell{min-width:0;border:1px solid #292a32;border-radius:8px;background:#101116;padding:10px}
   .am-meta-cell small{display:block;color:#777b88;font-size:9px;letter-spacing:.7px;text-transform:uppercase}
   .am-meta-cell span{display:block;margin-top:5px;color:#c9c6bf;font-size:10px;line-height:1.5;overflow-wrap:anywhere}
   .am-block{margin-top:13px;border:1px solid #303039;border-radius:9px;background:#101116;padding:12px}
   .am-block-label{display:flex;align-items:center;gap:7px;margin:0 0 8px;color:#a99a7a;font-size:9px;font-weight:700;letter-spacing:1px;text-transform:uppercase}
   .am-block-text{margin:0;color:#d4d1ca;font-size:12px;line-height:1.75;white-space:pre-wrap;overflow-wrap:anywhere}
   .am-events{display:grid;gap:7px;max-height:190px;overflow:auto}
   .am-event{border:1px solid #292a32;border-radius:7px;background:#15161c;padding:9px;color:#9b9da7;font-size:10px;line-height:1.5}
   .am-event p{margin:5px 0 0;color:#c9c6bf;white-space:pre-wrap;overflow-wrap:anywhere}
   .am-note-label{display:block;margin-top:14px;color:#aaaab2;font-size:10px;font-weight:600}
   .am-textarea{display:block;width:100%;min-height:90px;resize:vertical;margin-top:7px;border:1px solid #393943;border-radius:8px;background:#101116;padding:11px;color:#eeeae2;font:400 12px/1.6 Manrope,Arial,sans-serif;outline:none}
   .am-textarea::placeholder{color:#696d79}.am-textarea:focus{border-color:#a2824e;box-shadow:0 0 0 3px #d6ad6310}
   .am-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
   .am-action{min-height:35px;border:1px solid #6d5734;border-radius:8px;background:#d6ad630d;padding:0 11px;color:#e4c27e;font-size:10px;font-weight:650;transition:background .16s,border-color .16s}
   .am-action:hover:not(:disabled){background:#d6ad6320;border-color:#b08b50}
   .am-action.secondary{border-color:#3a3a43;background:#171820;color:#c0bdc4}
   .am-action:disabled{opacity:.38;cursor:not-allowed}
   .am-footnote{margin:13px 0 0;color:#777b88;font-size:10px;line-height:1.7}
   @media(max-width:900px){.am-columns{grid-template-columns:1fr}.am-queue{max-height:340px}.am-detail{min-height:300px}}
   @media(max-width:520px){.am-root{gap:15px}.am-head h2{font-size:22px}.am-intro{font-size:11px}.am-refresh{width:39px;padding:0;font-size:0}.am-toolbar{padding:11px}.am-select-wrap{flex:1;min-width:150px}.am-count{width:100%;margin-left:0}.am-panel{padding:12px}.am-meta-grid{grid-template-columns:1fr 1fr}.am-actions{display:grid;grid-template-columns:1fr 1fr}.am-action{min-height:40px;padding:6px 8px}}
  `}</style>
  <div className="am-head"><div><div className="am-kicker"><ShieldAlert size={15}/> TRUST & SAFETY</div><h2>Moderation queue</h2><p className="am-intro">Review only the material users voluntarily submit. No private conversation access or account enforcement controls.</p></div><button onClick={()=>void load()} disabled={busy} className="am-refresh" aria-label="Refresh queue"><RefreshCw size={15}/><span>Refresh queue</span></button></div>
  {error&&<p role="alert" className="am-alert am-error">{error}</p>}{notice&&<p role="status" className="am-alert am-notice">{notice}</p>}
  <div className="am-toolbar"><span className="am-filter-label">Filter reports</span><div className="am-select-wrap"><select aria-label="Filter moderation reports by status" value={filter} onChange={e=>setFilter(e.target.value)} className="am-select">{statuses.map(x=><option key={x} value={x}>{label(x)}</option>)}</select><ChevronDown size={15} className="am-chevron"/></div><span className="am-count"><strong>{reports.length}</strong> {reports.length===1?"report":"reports"}</span></div>
  <div className="am-columns">
   <section className="am-panel"><div className="am-panel-head"><div><h3 className="am-panel-title">Submitted reports</h3><p className="am-panel-sub">Select a report to inspect its submitted details.</p></div></div>
    {busy&&!selected?<div className="am-empty"><RefreshCw size={18}/>Loading reports…</div>:reports.length?<div className="am-queue">{reports.map(item=><button key={item.id} onClick={()=>void open(item)} className={"am-queue-item"+(selected?.id===item.id?" is-selected":"")}><div className="am-item-top"><span className="am-item-category">{label(item.category)}</span><span className="am-status">{label(item.status)}</span></div><div className="am-item-meta">{item.member?.email||"Member"} · {new Date(item.created_at).toLocaleDateString()}</div><p className="am-item-description">{item.description}</p></button>)}</div>:<div className="am-empty"><span className="am-empty-icon"><Flag size={18}/></span><strong>No reports in this queue</strong><span>New submissions matching this filter will appear here.</span></div>}
   </section>
   <section className="am-panel am-detail">{selected?<><div className="am-detail-top"><h3 className="am-detail-title">Report review</h3><span className="am-status">{label(selected.status)}</span></div><div className="am-meta-grid"><div className="am-meta-cell"><small>Reporter</small><span>{selected.member?.email||selected.reporter_uid}</span></div><div className="am-meta-cell"><small>Source</small><span>{label(selected.source_type)}</span></div><div className="am-meta-cell"><small>Category</small><span>{label(selected.category)}</span></div><div className="am-meta-cell"><small>Submitted</small><span>{new Date(selected.created_at).toLocaleString()}</span></div></div>{selected.source_label&&<div className="am-block"><p className="am-block-label">Reference</p><p className="am-block-text">{selected.source_label}</p></div>}<div className="am-block"><p className="am-block-label"><FileText size={12}/> User description</p><p className="am-block-text">{selected.description}</p></div>{selected.reported_excerpt&&<div className="am-block"><p className="am-block-label">User-submitted excerpt</p><p className="am-block-text">{selected.reported_excerpt}</p></div>}<div className="am-block"><p className="am-block-label"><Clock3 size={12}/> Internal activity</p>{events.length?<div className="am-events">{events.map(e=><div key={e.id} className="am-event"><span>{label(e.event_type)} · {e.actor_role} · {new Date(e.created_at).toLocaleString()}</span>{e.note&&<p>{e.note}</p>}</div>)}</div>:<p className="am-panel-sub">No internal activity recorded yet.</p>}</div><label className="am-note-label">Internal rationale or note<textarea value={note} onChange={e=>setNote(e.target.value)} maxLength={2000} rows={3} placeholder="Record the reason for your decision or internal handover." className="am-textarea"/></label><div className="am-actions">{selected.status!=="resolved"&&selected.status!=="dismissed"&&<>{[["in_review","Start review"],["escalated_to_founder","Escalate to Founder"],["resolved","Resolve"],["dismissed","Dismiss"]].map(([status,text])=><button key={status} disabled={busy||note.trim().length<5} onClick={()=>void act("update_moderation_report",status)} className="am-action">{text}</button>)}</>}<button disabled={busy||note.trim().length<1} onClick={()=>void act("add_moderation_internal_note")} className="am-action secondary">Add internal note</button></div><p className="am-footnote">Administrators may triage, document and escalate. They cannot suspend accounts, change roles, alter quotas, or enforce platform-wide policy. Founder handles enforcement.</p></>:<div className="am-empty" style={{minHeight:340}}><span className="am-empty-icon"><Flag size={18}/></span><strong>Select a report to review</strong><span>Report details and internal history will appear here.</span></div>}</section>
  </div>
 </div>;
}
