"use client";
import {useCallback,useEffect,useMemo,useState} from "react";
import {Bookmark,Check,ChevronRight,Copy,Edit3,MessageSquare,Search,Trash2,X} from "lucide-react";
import {useSparkAuth} from "@/components/auth-provider";
type SavedItem={id:string;title:string;content:string;conversation_id:string|null;model:string|null;created_at:string;updated_at:string};
type Props={onOpenConversation:(id:string)=>void};
export default function SavedItems({onOpenConversation}:Props){
 const {user}=useSparkAuth();
 const [items,setItems]=useState<SavedItem[]>([]);
 const [query,setQuery]=useState("");
 const [loading,setLoading]=useState(true);
 const [saving,setSaving]=useState(false);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [editingId,setEditingId]=useState<string|null>(null);
 const [editTitle,setEditTitle]=useState("");
 const [deleteId,setDeleteId]=useState<string|null>(null);
 const filtered=useMemo(()=>{const term=query.trim().toLowerCase();return term?items.filter(item=>(item.title+" "+item.content+" "+(item.model||"")).toLowerCase().includes(term)):items},[items,query]);
 const load=useCallback(async()=>{
  if(!user){setItems([]);setLoading(false);return}
  setLoading(true);setError("");
  try{const token=await user.getIdToken();const response=await fetch("/api/saved-items",{headers:{Authorization:"Bearer "+token},cache:"no-store"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not load saved items.");setItems(Array.isArray(data.items)?data.items:[])}
  catch(e){setError(e instanceof Error?e.message:"Could not load saved items.")}
  finally{setLoading(false)}
 },[user]);
 useEffect(()=>{void load()},[load]);
 const copy=async(item:SavedItem)=>{try{await navigator.clipboard.writeText(item.content);setNotice("Saved response copied to clipboard.");setError("")}catch{setError("Clipboard access is unavailable. Select the response text and copy it manually.")}};
 const saveTitle=async(id:string)=>{
  if(!user||!editTitle.trim())return;setSaving(true);setError("");
  try{const token=await user.getIdToken();const response=await fetch("/api/saved-items",{method:"PUT",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({id,title:editTitle.trim()})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not rename saved item.");setItems(current=>current.map(item=>item.id===id?data.item:item));setEditingId(null);setNotice("Saved item renamed.")}
  catch(e){setError(e instanceof Error?e.message:"Could not rename saved item.")}
  finally{setSaving(false)}
 };
 const remove=async(id:string)=>{
  if(!user)return;setSaving(true);setError("");
  try{const token=await user.getIdToken();const response=await fetch("/api/saved-items?id="+encodeURIComponent(id),{method:"DELETE",headers:{Authorization:"Bearer "+token}});const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not delete saved item.");setItems(current=>current.filter(item=>item.id!==id));setDeleteId(null);setNotice("Saved item deleted.")}
  catch(e){setError(e instanceof Error?e.message:"Could not delete saved item.")}
  finally{setSaving(false)}
 };
 return <main className="saved-page">
  <style jsx>{`
   .saved-page{width:min(100%,1100px);margin:0 auto;padding:38px 40px 44px;color:#eeeae1}
   .saved-head{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;margin-bottom:22px}.saved-head h1{font:700 clamp(30px,4vw,42px) Manrope,sans-serif;letter-spacing:-1.7px;margin:8px 0}.saved-head h1 span{color:#d6ad63}.saved-head p{font-size:12px;color:#9294a0;line-height:1.7;margin:0}
   .saved-search{display:flex;align-items:center;gap:9px;padding:11px 13px;border:1px solid #393842;border-radius:9px;background:#14151b;margin-bottom:16px;color:#9294a0}.saved-search input{flex:1;min-width:0;background:transparent;border:0;outline:none;color:#eeeae1;font-size:11px}
   .saved-notice,.saved-error{padding:10px 12px;border-radius:8px;font-size:10px;line-height:1.6;margin-bottom:12px}.saved-notice{border:1px solid #3d664b;background:#14251a;color:#b8e0c3}.saved-error{border:1px solid #774343;background:#2a1719;color:#f0b8b8}
   .saved-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.saved-card{min-width:0;padding:16px;border:1px solid #302f37;border-radius:10px;background:#14151b}.saved-card-top{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}.saved-card h2{font:650 13px Manrope,sans-serif;margin:0 0 5px;overflow-wrap:anywhere}.saved-meta{font-size:9px;color:#8d8f99;line-height:1.6}.saved-content{font-size:11px;color:#b9b6b1;line-height:1.7;white-space:pre-wrap;overflow-wrap:anywhere;margin:13px 0;max-height:190px;overflow:auto}.saved-actions{display:flex;align-items:center;gap:7px;flex-wrap:wrap;border-top:1px solid #2b2c34;padding-top:11px}.saved-actions button{display:inline-flex;align-items:center;gap:6px;padding:7px 9px;border:1px solid #3d3d47;border-radius:7px;background:#1a1b22;color:#c9c5bc;font-size:9px}.saved-actions button.primary{border-color:#705b3b;background:#d6ad6310;color:#e3c27e}.saved-actions button.danger{border-color:#754343;color:#e2aaaa}.saved-edit{display:flex;gap:7px;margin-top:10px}.saved-edit input{flex:1;min-width:0;padding:8px;border:1px solid #4a463d;border-radius:7px;background:#101116;color:#eeeae1;font-size:10px}.saved-empty{padding:30px 18px;text-align:center;border:1px dashed #3b3b44;border-radius:10px;color:#9294a0;font-size:11px;line-height:1.7}.saved-empty strong{display:block;color:#e5dfd2;font:650 14px Manrope,sans-serif;margin:8px 0}.saved-count{font-size:9px;color:#888a95;margin-bottom:12px}
   @media(max-width:720px){.saved-page{padding:28px 16px 32px}.saved-list{grid-template-columns:1fr}.saved-head{align-items:flex-start;flex-direction:column}}
  `}</style>
  <header className="saved-head"><div><div className="eyebrow"><span className="eyebrow-line"/> PERSONAL LIBRARY</div><h1>Saved Items<span>.</span></h1><p>Keep useful Spark AI responses in a private library so you can find and reuse them later.</p></div></header>
  {notice&&<div className="saved-notice" role="status">{notice}</div>}{error&&<div className="saved-error" role="alert">{error}</div>}
  <div className="saved-search" role="search"><Search size={15} aria-hidden="true"/><input aria-label="Search saved responses" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search saved responses…"/>{query&&<button onClick={()=>setQuery("")} aria-label="Clear search"><X size={13}/></button>}</div>
  <div className="saved-count">{filtered.length} of {items.length} saved items · 100 item limit</div>
  {loading?<div className="saved-empty">Loading your saved library…</div>:filtered.length===0?<div className="saved-empty"><Bookmark size={24}/><strong>{items.length?"No matching saved items":"Your saved library is empty"}</strong>{items.length?"Try a different search.":"Save a useful Spark AI response from any conversation to keep it here."}</div>:<div className="saved-list">{filtered.map(item=><article className="saved-card" key={item.id}>
   <div className="saved-card-top"><div><h2>{item.title}</h2><div className="saved-meta">{new Date(item.created_at).toLocaleString()} · {item.model||"Model not recorded"}</div></div><Bookmark size={16} color="#d6ad63"/></div>
   {editingId===item.id?<div className="saved-edit"><input value={editTitle} maxLength={120} onChange={event=>setEditTitle(event.target.value)} aria-label="Saved item title"/><button onClick={()=>void saveTitle(item.id)} disabled={saving} aria-label="Save new title"><Check size={12}/></button><button onClick={()=>setEditingId(null)} aria-label="Cancel rename"><X size={12}/></button></div>:null}
   <p className="saved-content">{item.content}</p>
   <div className="saved-actions"><button className="primary" onClick={()=>void copy(item)}><Copy size={12}/> Copy</button>{item.conversation_id&&<button onClick={()=>onOpenConversation(item.conversation_id!)}><MessageSquare size={12}/> Open conversation <ChevronRight size={12}/></button>}<button onClick={()=>{setEditingId(item.id);setEditTitle(item.title)}}><Edit3 size={12}/> Rename</button><button className="danger" onClick={()=>setDeleteId(item.id)}><Trash2 size={12}/> Delete</button></div>
  </article>)}</div>}
  {deleteId&&<div className="spark-dialog-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget&&!saving)setDeleteId(null)}}><section className="spark-confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="saved-delete-title"><div className="spark-dialog-icon"><Trash2 size={19}/></div><p className="spark-dialog-kicker">SAVED LIBRARY</p><h2 id="saved-delete-title">Remove this saved response?</h2><p>“{items.find(item=>item.id===deleteId)?.title||"This response"}” will be removed from your Saved Items. Your original conversation will remain in History.</p><div className="spark-dialog-actions"><button className="spark-dialog-secondary" onClick={()=>setDeleteId(null)} disabled={saving}>Keep response</button><button className="spark-dialog-danger" onClick={()=>void remove(deleteId)} disabled={saving}>{saving?"Removing…":"Remove saved item"}</button></div></section></div>}
 </main>
}
