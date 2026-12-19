"use client";
import {useCallback,useEffect,useState} from "react";
import {useSparkAuth} from "@/components/auth-provider";
import {ArrowLeft,LifeBuoy,MessageSquare,Plus,RefreshCw,Send} from "lucide-react";

type Ticket={id:string;subject:string;category:string;status:string;created_at:string;updated_at:string;last_message_at:string};
type Message={id:string;author_role:string;body:string;created_at:string};
const statusLabel=(value:string)=>value.replaceAll("_"," ");
export default function SupportCenter(){
 const {user}=useSparkAuth();
 const [tickets,setTickets]=useState<Ticket[]>([]);
 const [selected,setSelected]=useState<Ticket|null>(null);
 const [messages,setMessages]=useState<Message[]>([]);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [showNew,setShowNew]=useState(false);
 const [subject,setSubject]=useState("");
 const [category,setCategory]=useState("technical");
 const [message,setMessage]=useState("");
 const [reply,setReply]=useState("");
 const token=useCallback(async()=>user?user.getIdToken():"",[user]);
 const load=useCallback(async()=>{
  if(!user)return;setLoading(true);setError("");
  try{const r=await fetch("/api/support",{headers:{Authorization:"Bearer "+await token()},cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not load support tickets.");setTickets(Array.isArray(d.tickets)?d.tickets:[]);}
  catch(e){setError(e instanceof Error?e.message:"Could not load support tickets.");}
  finally{setLoading(false)}
 },[user,token]);
 useEffect(()=>{void load()},[load]);
 const open=async(ticket:Ticket)=>{
  if(!user)return;setBusy(true);setError("");setNotice("");
  try{const r=await fetch("/api/support?ticketId="+encodeURIComponent(ticket.id),{headers:{Authorization:"Bearer "+await token()},cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not open ticket.");setSelected(d.ticket);setMessages(Array.isArray(d.messages)?d.messages:[]);setShowNew(false);}
  catch(e){setError(e instanceof Error?e.message:"Could not open ticket.");}
  finally{setBusy(false)}
 };
 const create=async()=>{
  if(!user)return;setBusy(true);setError("");setNotice("");
  try{const r=await fetch("/api/support",{method:"POST",headers:{Authorization:"Bearer "+await token(),"Content-Type":"application/json"},body:JSON.stringify({subject,category,message})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not submit ticket.");setSubject("");setMessage("");setShowNew(false);await load();setNotice("Support request submitted.");if(d.ticket)await open(d.ticket);}
  catch(e){setError(e instanceof Error?e.message:"Could not submit ticket.");}
  finally{setBusy(false)}
 };
 const sendReply=async()=>{
  if(!user||!selected)return;setBusy(true);setError("");setNotice("");
  try{const r=await fetch("/api/support",{method:"POST",headers:{Authorization:"Bearer "+await token(),"Content-Type":"application/json"},body:JSON.stringify({action:"reply",ticketId:selected.id,message:reply})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not send reply.");setReply("");await open(selected);await load();setNotice("Reply added to your ticket.");}
  catch(e){setError(e instanceof Error?e.message:"Could not send reply.");}
  finally{setBusy(false)}
 };
 return <div className="space-y-6">
  <div className="flex flex-wrap items-center justify-between gap-3"><div><div className="flex items-center gap-2 text-xs font-semibold tracking-[.2em] text-[#d6ad63]"><LifeBuoy size={15}/> SUPPORT CENTER</div><h1 className="mt-2 text-2xl font-semibold text-white">How can we help?</h1><p className="mt-1 text-sm text-white/55">Send our team a request and follow the conversation here. For your security, please leave out passwords, API keys and payment credentials.</p></div><button onClick={()=>{setSelected(null);setShowNew(true)}} className="flex items-center gap-2 rounded-xl border border-[#d6ad63]/40 bg-[#d6ad63]/10 px-4 py-2.5 text-sm text-[#e7c98f]"><Plus size={16}/> New request</button></div>
  {error&&<div role="alert" className="rounded-xl border border-red-400/30 bg-red-400/10 p-3 text-sm text-red-200">{error}</div>}
  {notice&&<div role="status" className="rounded-xl border border-[#d6ad63]/25 bg-[#d6ad63]/10 p-3 text-sm text-[#e7c98f]">{notice}</div>}
  {showNew?<section className="rounded-2xl border border-white/10 bg-white/[.03] p-5"><div className="mb-4 flex items-center gap-2 text-white"><MessageSquare size={17}/> Create support request</div><label className="mb-1 block text-xs text-white/60">Subject</label><input value={subject} onChange={e=>setSubject(e.target.value)} maxLength={140} placeholder="Briefly describe the issue" className="mb-4 w-full rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-sm text-white outline-none"/><label className="mb-1 block text-xs text-white/60">Category</label><select value={category} onChange={e=>setCategory(e.target.value)} className="mb-4 w-full rounded-xl border border-white/10 bg-[#171717] px-3 py-3 text-sm text-white"><option value="account">Account</option><option value="billing">Billing</option><option value="technical">Technical</option><option value="knowledge_base">Knowledge Base</option><option value="other">Other</option></select><label className="mb-1 block text-xs text-white/60">Message</label><textarea value={message} onChange={e=>setMessage(e.target.value)} maxLength={10000} rows={5} placeholder="Explain what happened and what you expected…" className="w-full rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-sm text-white outline-none"/><div className="mt-4 flex gap-2"><button disabled={busy||subject.trim().length<4||!message.trim()} onClick={()=>void create()} className="rounded-xl bg-[#d6ad63] px-4 py-2.5 text-sm font-semibold text-black disabled:opacity-40">{busy?"Submitting…":"Submit request"}</button><button onClick={()=>setShowNew(false)} className="rounded-xl border border-white/10 px-4 py-2.5 text-sm text-white/70">Cancel</button></div></section>
  :selected?<section className="rounded-2xl border border-white/10 bg-white/[.03] p-5"><button onClick={()=>setSelected(null)} className="mb-4 flex items-center gap-2 text-xs text-white/55"><ArrowLeft size={14}/> All requests</button><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-lg font-semibold text-white">{selected.subject}</h2><p className="mt-1 text-xs capitalize text-white/45">{selected.category.replaceAll("_"," ")} · {statusLabel(selected.status)}</p></div><span className="rounded-full border border-white/10 px-3 py-1 text-xs capitalize text-white/65">{statusLabel(selected.status)}</span></div><div className="mt-5 space-y-3">{messages.map(m=><div key={m.id} className="rounded-xl border border-white/10 bg-black/20 p-4"><div className="mb-2 flex justify-between text-[11px] uppercase tracking-wider text-white/40"><span>{m.author_role==="member"?"You":"Spark AI Support"}</span><span>{new Date(m.created_at).toLocaleString()}</span></div><p className="whitespace-pre-wrap text-sm leading-6 text-white/80">{m.body}</p></div>)}</div>{selected.status==="closed"?<p className="mt-5 text-sm text-white/50">This ticket is closed. Create a new request if you need further help.</p>:<div className="mt-5"><textarea value={reply} onChange={e=>setReply(e.target.value)} maxLength={10000} rows={3} placeholder="Add a reply…" className="w-full rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-sm text-white outline-none"/><button disabled={busy||!reply.trim()} onClick={()=>void sendReply()} className="mt-2 flex items-center gap-2 rounded-xl bg-[#d6ad63] px-4 py-2.5 text-sm font-semibold text-black disabled:opacity-40"><Send size={15}/> Send reply</button></div>}</section>
  :<section className="rounded-2xl border border-white/10 bg-white/[.03] p-4"><div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-semibold text-white">Your requests</h2><button onClick={()=>void load()} className="rounded-lg p-2 text-white/55" aria-label="Refresh requests"><RefreshCw size={15}/></button></div>{loading?<p className="p-6 text-center text-sm text-white/45">Loading requests…</p>:tickets.length?<div className="divide-y divide-white/5">{tickets.map(t=><button key={t.id} onClick={()=>void open(t)} className="flex w-full items-center justify-between gap-3 py-4 text-left"><span className="min-w-0"><span className="block truncate text-sm font-medium text-white">{t.subject}</span><span className="mt-1 block text-xs capitalize text-white/40">{t.category.replaceAll("_"," ")} · Updated {new Date(t.updated_at).toLocaleDateString()}</span></span><span className="shrink-0 rounded-full border border-white/10 px-2.5 py-1 text-[11px] capitalize text-white/60">{statusLabel(t.status)}</span></button>)}</div>:<div className="p-8 text-center"><MessageSquare className="mx-auto mb-3 text-white/25" size={25}/><p className="text-sm text-white/70">No support requests yet.</p><p className="mt-1 text-xs text-white/40">Create a request if you need assistance.</p></div>}</section>}
 </div>;
}
