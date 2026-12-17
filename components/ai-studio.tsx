"use client";
import {useState} from "react";
import StudioBuilder from "@/components/studio-builder";
import {BookOpen,Code2,FileText,Lightbulb,PenLine,Search,ArrowUpRight,Workflow} from "lucide-react";
type Props={chatAvailable:boolean;onUsePrompt:(prompt:string)=>void};
const tasks=[
 {title:"Writing & editing",description:"Draft, rewrite, polish and structure content.",icon:PenLine,prompt:"Act as my writing and editing assistant. Help me create clear, polished writing. Ask for essential missing context, preserve my intended meaning, and provide a clean final draft."},
 {title:"Coding assistant",description:"Plan code, explain errors and review implementations.",icon:Code2,prompt:"Act as a careful software engineering assistant. Help me plan, implement, debug and review code. Explain assumptions, identify risks, and provide complete, testable solutions."},
 {title:"Research brief",description:"Structure research questions and findings; live web search is not enabled in this preview.",icon:Search,prompt:"Help me research the subject I provide. Separate established facts from uncertainty, organise key findings, and identify what still needs verification."},
 {title:"Document analyst",description:"Summarise documents and extract useful information.",icon:FileText,prompt:"Act as a document analyst. Summarise the material I provide, extract important facts, identify inconsistencies, and cite relevant sections when available."},
 {title:"Learning companion",description:"Understand difficult topics through guided explanations.",icon:BookOpen,prompt:"Act as my learning companion. Explain the topic in clear stages, use practical examples, check my understanding, and adapt the depth to my questions."},
 {title:"Ideas & planning",description:"Turn rough ideas into practical plans and next steps.",icon:Lightbulb,prompt:"Help me turn my idea into a practical plan. Clarify the objective, identify constraints and risks, organise the work into stages, and define measurable next steps."}
];
export default function AIStudio({chatAvailable,onUsePrompt}:Props){
 const [customPrompt,setCustomPrompt]=useState("");
 return <div className="ai-studio-page"><style jsx>{`
 .ai-studio-page{width:min(100%,1120px);margin:0 auto;padding:40px 42px 32px;flex:1;color:#eeeae1}
 .studio-head{margin-bottom:24px}.studio-head h1{font:700 clamp(34px,4vw,48px) Manrope,sans-serif;letter-spacing:-2px;margin:10px 0 7px}.studio-head h1 span{color:var(--gold)}.studio-head p{font-size:12px;color:#9294a0;line-height:1.7;max-width:660px;margin:0}
 .task-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.task-card{display:flex;gap:13px;padding:17px;border:1px solid #302f37;border-radius:11px;background:#15161c;min-width:0}
 .task-icon{width:38px;height:38px;flex:none;display:grid;place-items:center;border-radius:9px;background:#9c83ef14;color:#b5a0fa}.task-copy{min-width:0;flex:1}.task-copy h2{font:650 13px Manrope,sans-serif;margin:1px 0 6px}.task-copy p{font-size:10px;line-height:1.6;color:#9294a0;margin:0 0 12px}
 .task-use,.custom-use{display:inline-flex;align-items:center;gap:7px;padding:8px 10px;border:1px solid #75603d;border-radius:7px;background:#d6ad6312;color:#e4c47e;font-size:9px}.task-use:disabled,.custom-use:disabled{opacity:.45;cursor:not-allowed}
 .custom-panel{margin:18px 0 30px;padding:18px;border:1px solid #393640;border-radius:11px;background:#14151b}.custom-panel h2{font:650 14px Manrope,sans-serif;margin:0 0 6px}.custom-panel p{font-size:10px;color:#9294a0;margin:0 0 12px;line-height:1.6}.custom-panel textarea{width:100%;min-height:100px;resize:vertical;border:1px solid #393842;border-radius:8px;background:#101116;color:#eeeae1;padding:12px;font:11px 'DM Sans',sans-serif;line-height:1.6;outline:none}.custom-panel textarea:focus{border-color:#a2824e}
 .section-label{display:flex;align-items:center;gap:12px;margin:0 0 13px;color:#a99b80;font-size:9px;font-weight:700;letter-spacing:1.5px}.section-label:after{content:"";height:1px;background:#292a32;flex:1}.workflow-intro{display:flex;align-items:center;gap:8px;color:#9294a0;font-size:10px;margin:0 0 12px}
 @media(max-width:760px){.ai-studio-page{padding:30px 18px 22px}.task-grid{grid-template-columns:1fr}.custom-panel{padding:15px}}
 `}</style>
 <header className="studio-head"><div className="eyebrow"><span className="eyebrow-line"/> CREATION & PRODUCTIVITY</div><h1>AI Studio<span>.</span></h1><p>Choose a focused assistant for writing, coding, research, learning or planning. You can also build private reusable workflows below.</p></header>
 <div className="section-label">SPECIALIST WORKSPACES</div>
 <div className="task-grid">{tasks.map(task=>{const Icon=task.icon;return <article className="task-card" key={task.title}><span className="task-icon"><Icon size={18}/></span><div className="task-copy"><h2>{task.title}</h2><p>{task.description}</p><button className="task-use" disabled={!chatAvailable} onClick={()=>onUsePrompt(task.prompt)}>Use in chat <ArrowUpRight size={12}/></button></div></article>})}</div>
 <section className="custom-panel"><h2>Custom instruction</h2><p>Describe the task and the result you want. Your instruction will be placed in a new chat; it will not run until chat is enabled.</p><textarea value={customPrompt} onChange={event=>setCustomPrompt(event.target.value)} maxLength={6000} placeholder="Tell Spark AI what you want to accomplish…"/><div style={{display:"flex",justifyContent:"flex-end",marginTop:10}}><button className="custom-use" disabled={!chatAvailable||!customPrompt.trim()} onClick={()=>onUsePrompt(customPrompt.trim())}>Continue in chat <ArrowUpRight size={12}/></button></div></section>
 <div className="section-label">YOUR REUSABLE WORKFLOWS</div><p className="workflow-intro"><Workflow size={14}/> Build private workflow drafts with version history. Workflow execution remains disabled until the execution safety milestone is approved.</p><StudioBuilder mode="studio"/>
 </div>;
}
