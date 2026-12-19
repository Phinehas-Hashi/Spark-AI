"use client";
import {useMemo,useState} from "react";
import {ArrowUpRight,Code2,Copy,Download,FileText,Image,LayoutDashboard,Play,Table2,Upload,Workflow} from "lucide-react";
import StudioBuilder from "@/components/studio-builder";
import {extractChatAttachment,type ChatAttachment} from "@/lib/knowledge/chat-attachment";
type Props={chatAvailable:boolean;onUsePrompt:(prompt:string)=>void};
const tabs=[
 {id:"Code Studio",icon:Code2,description:"Write and review code with a safe local HTML preview."},
 {id:"Document Lab",icon:FileText,description:"Extract and organise information from your documents."},
 {id:"Data & Analyse",icon:Table2,description:"Inspect CSV data locally and prepare structured analysis."},
 {id:"Image Studio",icon:Image,description:"Create and refine image prompts; image generation is not enabled."},
 {id:"App Builder",icon:LayoutDashboard,description:"Turn a product idea into an implementation brief."}
] as const;
const starterCode='<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>My project</title>\n  <style>body{font-family:system-ui;padding:2rem;background:#111;color:#eee}button{padding:.7rem 1rem;border:0;border-radius:8px;background:#d6ad63;color:#17130d}</style>\n</head>\n<body>\n  <h1>Hello, Spark AI</h1>\n  <p>Start building your idea here.</p>\n  <button>Explore</button>\n</body>\n</html>';
function safePreviewHtml(source:string){
 const csp = "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:;\">";
 return /<head[^>]*>/i.test(source) ? source.replace(/<head([^>]*)>/i, "<head$1>" + csp) : csp + source;
}
function parseCsv(text:string):string[][]{
 const rows:string[][]=[];let row:string[]=[],field="",quoted=false;
 for(let i=0;i<text.length;i++){
  const ch=text[i];
  if(quoted){if(ch==='"'&&text[i+1]==='"'){field+='"';i++}else if(ch==='"')quoted=false;else field+=ch}
  else if(ch==='"'&&field.length===0)quoted=true;
  else if(ch===","){row.push(field);field=""}
  else if(ch==="\n"){row.push(field);rows.push(row);row=[];field=""}
  else if(ch!=="\r")field+=ch;
  if(rows.length>5000)throw new Error("CSV files are limited to 5,000 rows in this preview.");
 }
 row.push(field);if(row.some(value=>value.trim()))rows.push(row);
 return rows.filter(value=>value.some(cell=>cell.trim()));
}
export default function AIStudio({chatAvailable,onUsePrompt}:Props){
 const [activeTab,setActiveTab]=useState<string>("Code Studio");
 const [code,setCode]=useState(starterCode);
 const [language,setLanguage]=useState("html");
 const [showPreview,setShowPreview]=useState(true);
 const [notice,setNotice]=useState("");
 const [error,setError]=useState("");
 const [docAttachment,setDocAttachment]=useState<ChatAttachment|null>(null);
 const [documentLoading,setDocumentLoading]=useState(false);
 const [csvName,setCsvName]=useState("");
 const [csvRows,setCsvRows]=useState<string[][]>([]);
 const [csvError,setCsvError]=useState("");
 const [imagePrompt,setImagePrompt]=useState("");
 const [imageStyle,setImageStyle]=useState("Editorial illustration");
 const [appName,setAppName]=useState("");
 const [appPlatform,setAppPlatform]=useState("Web application");
 const [appDescription,setAppDescription]=useState("");
 const [appFeatures,setAppFeatures]=useState("");
 const csvHeaders=csvRows[0]||[];
 const csvData=csvRows.slice(1);
 const csvStats=useMemo(()=>csvHeaders.map((header,index)=>({header:header||"Column "+(index+1),missing:csvData.filter(row=>!(row[index]||"").trim()).length})),[csvHeaders,csvData]);
 const send=(prompt:string)=>{if(!chatAvailable)return;onUsePrompt(prompt)};
 const copy=async(value:string)=>{try{await navigator.clipboard.writeText(value);setNotice("Copied to clipboard.");setError("")}catch{setError("Clipboard access is unavailable in this browser. Select and copy the text manually.")}};
 const downloadCode=()=>{const blob=new Blob([code],{type:language==="html"?"text/html":"text/plain"}),url=URL.createObjectURL(blob),link=document.createElement("a");link.href=url;link.download=language==="html"?"spark-ai-project.html":"spark-ai-project.txt";link.click();URL.revokeObjectURL(url);setNotice("Code download prepared.")};
 const loadDocument=async(file?:File)=>{
  if(!file)return;setDocumentLoading(true);setError("");setNotice("");
  try{setDocAttachment(await extractChatAttachment(file));setNotice("Document text extracted locally. Choose an analysis task below.")}
  catch(e){setDocAttachment(null);setError(e instanceof Error?e.message:"Could not read this document.")}
  finally{setDocumentLoading(false)}
 };
 const loadCsv=async(file?:File)=>{
  if(!file)return;setCsvError("");setCsvRows([]);setCsvName("");
  try{if(file.size>5*1024*1024)throw new Error("CSV files must be 5 MB or smaller.");const rows=parseCsv(await file.text());if(rows.length<2)throw new Error("Add a CSV with a header row and at least one data row.");setCsvRows(rows);setCsvName(file.name);setNotice("CSV loaded and inspected locally.")}
  catch(e){setCsvError(e instanceof Error?e.message:"Could not read this CSV.")}
 };
 const documentPrompt=(task:string)=>{if(!docAttachment)return;send(task+"\n\nDocument: "+docAttachment.name+"\n\n"+docAttachment.text)};
 const csvPrompt=()=>{if(!csvRows.length)return;const sample=[csvHeaders,...csvData.slice(0,30)].map(row=>row.map(value=>'"'+value.replace(/"/g,'""')+'"').join(",")).join("\n").slice(0,6000);send("Analyse this CSV dataset. Explain its structure, data quality, useful patterns, possible visualisations and limitations. Do not invent values.\nFile: "+csvName+"\nRows: "+csvData.length+"\nColumns: "+csvHeaders.join(", ")+"\nMissing values by column: "+csvStats.map(item=>item.header+": "+item.missing).join("; ")+"\nSample (header plus first 30 rows):\n"+sample)};
 const appBrief=()=>{const brief="Create an implementation plan for this application.\nName: "+(appName||"Untitled project")+"\nPlatform: "+appPlatform+"\nDescription: "+appDescription+"\nRequired features: "+appFeatures+"\nProvide architecture, user flows, data model, security, milestones, acceptance tests and a staged build plan. Do not claim deployment or execution.";send(brief)};
 return <main className="ai-studio-page">
  <style jsx>{`
   .ai-studio-page{width:min(100%,1180px);margin:0 auto;padding:38px 40px 42px;flex:1;color:#eeeae1}
   .studio-head{margin-bottom:20px}.studio-head h1{font:700 clamp(30px,4vw,42px) Manrope,sans-serif;letter-spacing:-1.7px;margin:8px 0}.studio-head h1 span{color:#d6ad63}.studio-head p{font-size:13px;color:#9294a0;line-height:1.7;max-width:700px;margin:0}
   .studio-tabs{display:flex;gap:6px;overflow-x:auto;padding:5px 0 13px;border-bottom:1px solid #292a32;margin-bottom:18px;scrollbar-width:thin}.studio-tab{display:flex;align-items:center;gap:8px;white-space:nowrap;padding:10px 12px;border:1px solid transparent;border-radius:8px;background:transparent;color:#9294a0;font-size:10px}.studio-tab.active{border-color:#665236;background:#d6ad6310;color:#e7c67e}
   .studio-layout{display:grid;grid-template-columns:minmax(0,1fr) 255px;gap:15px;align-items:start}.studio-panel{min-width:0;padding:18px;border:1px solid #302f37;border-radius:11px;background:#14151b}.studio-side{padding:16px;border:1px solid #302f37;border-radius:11px;background:#14151b}.studio-side h2{font:650 13px Manrope,sans-serif;margin:0 0 8px}.studio-side p{font-size:10px;color:#9294a0;line-height:1.7;margin:0 0 12px}
   .studio-panel h2{font:650 15px Manrope,sans-serif;margin:0 0 6px}.studio-panel>p{font-size:11px;color:#9294a0;line-height:1.65;margin:0 0 15px}.studio-field{display:flex;flex-direction:column;gap:7px;min-width:0}.studio-field label{font-size:10px;color:#c7c3bd}.studio-field input,.studio-field select,.studio-field textarea{width:100%;padding:10px 11px;border:1px solid #393842;border-radius:8px;background:#101116;color:#eeeae1;font:11px 'DM Sans',sans-serif;outline:none}.studio-field textarea{min-height:125px;resize:vertical;line-height:1.6}.studio-field input:focus,.studio-field select:focus,.studio-field textarea:focus{border-color:#947344}
   .studio-row{display:flex;align-items:center;gap:9px;flex-wrap:wrap;margin-bottom:11px}.studio-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;padding:9px 11px;border:1px solid #51452f;border-radius:7px;background:#d6ad6310;color:#e2c27d;font-size:10px}.studio-btn.secondary{border-color:#3b3c45;background:#1a1b22;color:#c9c5bd}.studio-btn:disabled{opacity:.45;cursor:not-allowed}
   .studio-editor{width:100%;min-height:310px;padding:14px;border:1px solid #393842;border-radius:8px;background:#0d0e13;color:#d8d3c7;font:11px/1.7 ui-monospace,SFMono-Regular,monospace;resize:vertical;outline:none}.studio-editor:focus{border-color:#947344}.studio-preview{width:100%;height:280px;border:1px solid #393842;border-radius:8px;background:#fff}.studio-preview-note{font-size:9px;color:#858794;margin:7px 0 0}
   .studio-file{display:inline-flex;align-items:center;gap:8px;padding:10px 12px;border:1px dashed #665236;border-radius:8px;color:#e2c27d;font-size:10px;cursor:pointer}.studio-file input{display:none}
   .studio-result{margin-top:12px;padding:12px;border:1px solid #373842;border-radius:8px;background:#101116;color:#c8c4bb;font-size:10px;line-height:1.7;overflow-wrap:anywhere}.studio-table-wrap{overflow:auto;border:1px solid #34343d;border-radius:8px;margin-top:12px}.studio-table{width:100%;border-collapse:collapse;font-size:10px;min-width:420px}.studio-table th,.studio-table td{padding:8px 10px;border-bottom:1px solid #292a32;text-align:left;max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.studio-table th{color:#d8bd82;background:#191a21}.studio-table td{color:#bdb9b2}
   .studio-status{padding:10px 12px;border:1px solid #51452f;border-radius:8px;background:#d6ad630b;color:#d8bd82;font-size:10px;line-height:1.6;margin:0 0 12px}.studio-error{padding:10px 12px;border:1px solid #754b4b;border-radius:8px;background:#241819;color:#e7b4b4;font-size:10px;line-height:1.6;margin:0 0 12px}
   .studio-workflows{margin-top:26px;padding-top:22px;border-top:1px solid #292a32}.studio-workflows-head{display:flex;align-items:center;gap:8px;color:#d6bd8b;font-size:10px;letter-spacing:1.2px;font-weight:700;margin-bottom:12px}
   .studio-app-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.studio-app-grid .studio-field.full{grid-column:1/-1}
   @media(max-width:900px){.studio-layout{grid-template-columns:1fr}.studio-side{order:-1}}
   @media(max-width:680px){.ai-studio-page{padding:28px 16px 32px}.studio-panel{padding:15px}.studio-app-grid{grid-template-columns:1fr}.studio-editor{min-height:260px}}
  `}</style>
  <header className="studio-head"><div className="eyebrow"><span className="eyebrow-line"/> CREATION & PRODUCTIVITY</div><h1>AI Studio<span>.</span></h1><p>Build, analyse and refine ideas using practical workspaces. Tools that are not supported by the current free model set are clearly marked rather than simulated.</p></header>
  <nav className="studio-tabs" aria-label="AI Studio tools">{tabs.map(tab=>{const Icon=tab.icon;return <button key={tab.id} className={"studio-tab"+(activeTab===tab.id?" active":"")} onClick={()=>{setActiveTab(tab.id);setNotice("");setError("");setCsvError("")}}><Icon size={14}/>{tab.id}</button>})}</nav>
  {notice&&<div className="studio-status" role="status">{notice}</div>}
  {error&&<div className="studio-error" role="alert">{error}</div>}
  {activeTab==="Code Studio"&&<div className="studio-layout">
   <section className="studio-panel"><h2>Code Studio</h2><p>Edit code, preview static HTML in an isolated sandbox, download it or send it to Spark AI for review.</p>
    <div className="studio-row"><div className="studio-field"><label htmlFor="code-language">Language</label><select id="code-language" value={language} onChange={event=>setLanguage(event.target.value)}><option value="html">HTML</option><option value="css">CSS / text</option><option value="javascript">JavaScript / text</option><option value="typescript">TypeScript / text</option><option value="python">Python / text</option></select></div><button className="studio-btn secondary" onClick={()=>setShowPreview(value=>!value)}><Play size={12}/>{showPreview?"Hide preview":"Show preview"}</button><button className="studio-btn secondary" onClick={()=>void copy(code)}><Copy size={12}/>Copy</button><button className="studio-btn secondary" onClick={downloadCode}><Download size={12}/>Download</button></div>
    <textarea className="studio-editor" value={code} maxLength={12000} onChange={event=>setCode(event.target.value)} spellCheck={false} aria-label="Code editor"/>
    {showPreview&&<><h2 style={{marginTop:16}}>Local preview</h2>{language==="html"?<iframe className="studio-preview" title="Sandboxed HTML preview" sandbox="" srcDoc={safePreviewHtml(code)}/>:<pre className="studio-result">{code.slice(0,12000)}</pre>}<p className="studio-preview-note">HTML preview runs in an isolated iframe with scripts and external network requests blocked. Other languages are shown as text; no server execution is available.</p></>}
    <div className="studio-row" style={{marginTop:14}}><button className="studio-btn" disabled={!chatAvailable||!code.trim()} onClick={()=>send("Review this code for correctness, accessibility, security and maintainability. Explain important findings and propose focused fixes. Do not claim the code was executed.\n\n"+code.slice(0,9000))}>Review with Spark AI <ArrowUpRight size={12}/></button></div>
   </section>
   <aside className="studio-side"><h2>Code Assistant</h2><p>{chatAvailable?"Send the current code to Spark AI for explanation, review or a refactor plan.":"Chat is paused. You can still edit, preview, copy and download code locally."}</p><div className="studio-result">Supported locally: HTML preview, text editing, copy and download. Code execution is not enabled.</div></aside>
  </div>}
  {activeTab==="Document Lab"&&<div className="studio-layout">
   <section className="studio-panel"><h2>Document Lab</h2><p>Extract selectable text locally from PDF, TXT, Markdown or CSV. The extracted content is only sent when you choose an analysis action.</p>
    <label className="studio-file"><Upload size={14}/>{documentLoading?"Reading document…" :docAttachment?"Replace document":"Choose document"}<input type="file" accept=".pdf,.txt,.md,.csv,application/pdf,text/plain,text/markdown,text/csv" disabled={documentLoading} onChange={event=>{const file=event.currentTarget.files?.[0];event.currentTarget.value="";if(file)void loadDocument(file)}}/></label>
    {docAttachment&&<div className="studio-result"><strong>{docAttachment.name}</strong><br/>{docAttachment.text.length.toLocaleString()} characters extracted locally · {Math.ceil(docAttachment.text.length/4).toLocaleString()} estimated tokens<br/><pre style={{whiteSpace:"pre-wrap",maxHeight:180,overflow:"auto",marginTop:8}}>{docAttachment.text.slice(0,1800)}</pre></div>}
    <div className="studio-row" style={{marginTop:14}}><button className="studio-btn" disabled={!chatAvailable||!docAttachment} onClick={()=>documentPrompt("Summarise this document. Identify its purpose, key points, conclusions and any important caveats.")}>Summarise</button><button className="studio-btn secondary" disabled={!chatAvailable||!docAttachment} onClick={()=>documentPrompt("Extract key facts, dates, names, figures and decisions from this document. Organise them in a clear table where useful.")}>Extract key facts</button><button className="studio-btn secondary" disabled={!chatAvailable||!docAttachment} onClick={()=>documentPrompt("Turn this document into a practical action list. Identify tasks, owners if stated, deadlines if stated, dependencies and unresolved questions.")}>Create action list</button></div>
   </section>
   <aside className="studio-side"><h2>Document safeguards</h2><p>Files are read locally and are not uploaded to a storage bucket by this tool. Only the extracted text is included when you send an analysis prompt.</p><div className="studio-result">Maximum 5 MB · PDF up to 20 pages · 9,000 extracted characters per attachment. Scanned PDFs should be added to Knowledge Base for OCR.</div></aside>
  </div>}
  {activeTab==="Data & Analyse"&&<div className="studio-layout">
   <section className="studio-panel"><h2>Data & Analyse</h2><p>Inspect CSV structure and missing values in your browser, then ask Spark AI to analyse a bounded sample.</p>
    <label className="studio-file"><Upload size={14}/>{csvName||"Choose CSV file"}<input type="file" accept=".csv,text/csv" onChange={event=>{const file=event.currentTarget.files?.[0];event.currentTarget.value="";if(file)void loadCsv(file)}}/></label>
    {csvError&&<div className="studio-error" role="alert" style={{marginTop:12}}>{csvError}</div>}
    {csvRows.length>0&&<><div className="studio-result">{csvName} · {csvData.length.toLocaleString()} data rows · {csvHeaders.length} columns · up to 30 rows are sent to the AI for analysis.</div><div className="studio-table-wrap"><table className="studio-table"><thead><tr>{csvHeaders.map((header,index)=><th key={index}>{header||"Column "+(index+1)}</th>)}</tr></thead><tbody>{csvData.slice(0,8).map((row,index)=><tr key={index}>{csvHeaders.map((_,col)=><td key={col}>{row[col]||"—"}</td>)}</tr>)}</tbody></table></div><div className="studio-result">Missing values: {csvStats.map(item=>item.header+" ("+item.missing+")").join(" · ")}</div></>}
    <div className="studio-row" style={{marginTop:14}}><button className="studio-btn" disabled={!chatAvailable||csvRows.length<2} onClick={csvPrompt}>Analyse dataset with Spark AI <ArrowUpRight size={12}/></button></div>
   </section>
   <aside className="studio-side"><h2>Data handling</h2><p>CSV parsing and the sample preview run locally. The AI receives only the header, summary counts and first 30 rows when you select Analyse.</p><div className="studio-result">Maximum 5 MB · 5,000 rows · first 30 rows included in the AI prompt. Remove confidential values before sending.</div></aside>
  </div>}
  {activeTab==="Image Studio"&&<div className="studio-layout">
   <section className="studio-panel"><h2>Image Studio</h2><p>Develop a detailed visual brief and refine your image prompt. You can prepare and refine an image brief here. Image generation is not currently included in the five-model free chat catalogue.</p>
    <div className="studio-app-grid"><div className="studio-field"><label htmlFor="image-style">Visual direction</label><select id="image-style" value={imageStyle} onChange={event=>setImageStyle(event.target.value)}><option>Editorial illustration</option><option>Photorealistic</option><option>Minimal 3D render</option><option>Product photography</option><option>Flat vector artwork</option><option>Architectural visualisation</option></select></div><div className="studio-field"><label htmlFor="image-prompt">Image brief</label><textarea id="image-prompt" value={imagePrompt} maxLength={3000} onChange={event=>setImagePrompt(event.target.value)} placeholder="Describe the subject, composition, setting, lighting, mood and intended use…"/></div></div>
    <div className="studio-row" style={{marginTop:14}}><button className="studio-btn secondary" disabled={!imagePrompt.trim()} onClick={()=>void copy("Visual style: "+imageStyle+"\nImage brief: "+imagePrompt)}>Copy image brief <Copy size={12}/></button><button className="studio-btn" disabled={!chatAvailable||!imagePrompt.trim()} onClick={()=>send("Help refine this image-generation prompt. Improve composition, subject detail, lighting, style and negative constraints. Do not claim to generate an image.\nVisual style: "+imageStyle+"\nBrief: "+imagePrompt)}>Refine with Spark AI <ArrowUpRight size={12}/></button></div>
   </section>
   <aside className="studio-side"><h2>Generation status</h2><p>Prompt design is available. Image generation itself is not enabled in this free-only preview, so this workspace does not display fake generation controls or placeholder images.</p></aside>
  </div>}
  {activeTab==="App Builder"&&<div className="studio-layout">
   <section className="studio-panel"><h2>App Builder</h2><p>Describe the product you want to build. Spark AI can turn the brief into architecture, milestones and acceptance criteria when chat is enabled.</p>
    <div className="studio-app-grid"><div className="studio-field"><label htmlFor="app-name">Project name</label><input id="app-name" value={appName} onChange={event=>setAppName(event.target.value)} placeholder="e.g. Customer portal"/></div><div className="studio-field"><label htmlFor="app-platform">Platform</label><select id="app-platform" value={appPlatform} onChange={event=>setAppPlatform(event.target.value)}><option>Web application</option><option>Mobile application</option><option>Desktop application</option><option>API or backend service</option><option>AI agent application</option></select></div><div className="studio-field full"><label htmlFor="app-description">What should the app do?</label><textarea id="app-description" value={appDescription} maxLength={3000} onChange={event=>setAppDescription(event.target.value)} placeholder="Describe the problem, users and expected outcome…"/></div><div className="studio-field full"><label htmlFor="app-features">Required features</label><textarea id="app-features" value={appFeatures} maxLength={2000} onChange={event=>setAppFeatures(event.target.value)} placeholder="List the main features, integrations and constraints…"/></div></div>
    <div className="studio-row" style={{marginTop:14}}><button className="studio-btn" disabled={!chatAvailable||!appDescription.trim()} onClick={appBrief}>Create implementation brief <ArrowUpRight size={12}/></button></div>
   </section>
   <aside className="studio-side"><h2>Build process</h2><p>The brief will ask Spark AI for a system architecture, user flows, data model, security plan, milestones and acceptance tests. It does not create files or deploy code automatically.</p><div className="studio-result">Generated plans are proposals. Review and test all code before use.</div></aside>
  </div>}
  <section className="studio-workflows"><div className="studio-workflows-head"><Workflow size={14}/> YOUR REUSABLE WORKFLOWS</div><StudioBuilder mode="studio"/></section>
 </main>;
}
