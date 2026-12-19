"use client";
import {BriefcaseBusiness,Code2,GraduationCap,PenLine,Search,Rocket,ArrowUpRight,Workflow} from "lucide-react";
import StudioBuilder from "@/components/studio-builder";
type Props={chatAvailable:boolean;onUsePrompt:(prompt:string)=>void};
const agents=[
 {name:"Study Coach",description:"Build learning plans, break down difficult topics and practise concepts.",icon:GraduationCap,prompt:"Act as my Study Coach. Ask what I am learning and my target date, then create a realistic study plan, explain difficult concepts with examples, and test my understanding with short practice questions."},
 {name:"Code Assistant",description:"Plan, write, debug and review software with clear explanations.",icon:Code2,prompt:"Act as my Code Assistant. First understand the language, framework and goal. Help me plan, write, debug and review code. Explain trade-offs, identify security risks, and provide complete testable changes without claiming tests were run when they were not."},
 {name:"Research Agent",description:"Structure research questions, compare evidence and identify gaps.",icon:Search,prompt:"Act as my Research Agent. Help define the research question, organise evidence I provide, distinguish facts from assumptions, identify conflicting claims and list what still needs external verification. Do not pretend to have live web access."},
 {name:"Content Creator",description:"Create articles, scripts, social content and brand messaging.",icon:PenLine,prompt:"Act as my Content Creator. Clarify the audience, purpose and channel, then develop a strong content angle and produce polished original content in the requested format."},
 {name:"Project Builder",description:"Turn an idea into architecture, milestones and actionable tasks.",icon:Rocket,prompt:"Act as my Project Builder. Turn my idea into a delivery plan with scope, assumptions, architecture, milestones, dependencies, risks and clear acceptance criteria. Keep the plan practical and prioritised."},
 {name:"Business Advisor",description:"Organise business ideas, operations, customer strategy and planning.",icon:BriefcaseBusiness,prompt:"Act as my Business Advisor. Help analyse the business objective, customers, value proposition, operations, costs, risks and execution plan. Separate assumptions from verified facts and explain trade-offs."}
];
export default function AIAgents({chatAvailable,onUsePrompt}:Props){
 return <main className="agents-page">
  <style jsx>{`
   .agents-page{width:min(100%,1120px);margin:0 auto;padding:38px 40px 42px;color:#eeeae1}
   .agents-head{display:flex;align-items:flex-end;justify-content:space-between;gap:18px;margin-bottom:22px}.agents-head h1{font:700 clamp(30px,4vw,42px) Manrope,sans-serif;letter-spacing:-1.7px;margin:8px 0}.agents-head h1 span{color:#d6ad63}.agents-head p{font-size:13px;color:#9294a0;line-height:1.65;margin:0;max-width:620px}.agents-create{display:inline-flex;align-items:center;gap:8px;padding:10px 12px;border:1px solid #51452f;border-radius:8px;background:#d6ad630e;color:#e4c47e;font-size:10px;white-space:nowrap}
   .agents-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.agent-card{padding:17px;border:1px solid #302f37;border-radius:11px;background:#14151b;min-width:0}.agent-card-top{display:flex;align-items:center;gap:11px;margin-bottom:12px}.agent-icon{width:39px;height:39px;display:grid;place-items:center;border-radius:9px;background:#a58ae51a;color:#b8a4f4}.agent-card h2{font:650 13px Manrope,sans-serif;margin:0}.agent-card p{font-size:11px;color:#9294a0;line-height:1.65;min-height:52px;margin:0 0 13px}.agent-use{display:inline-flex;align-items:center;gap:7px;padding:9px 11px;border:1px solid #705a39;border-radius:7px;background:#d6ad630e;color:#e2c27d;font-size:10px}.agent-use:disabled{opacity:.45;cursor:not-allowed}
   .agent-builder{margin-top:30px;padding-top:22px;border-top:1px solid #2a2b32}.agent-builder-head{display:flex;align-items:center;gap:9px;color:#d6bd8b;font-size:10px;letter-spacing:1.3px;font-weight:700;margin-bottom:12px}
   @media(max-width:920px){.agents-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
   @media(max-width:650px){.agents-page{padding:28px 16px 32px}.agents-grid{grid-template-columns:1fr}.agents-head{align-items:flex-start;flex-direction:column}.agent-card p{min-height:0}}
  `}</style>
  <header className="agents-head"><div><div className="eyebrow"><span className="eyebrow-line"/> SPECIALIST ASSISTANTS</div><h1>AI Agents<span>.</span></h1><p>Start with a focused assistant or create a private agent with your own instructions. Agent actions and external execution remain disabled in this preview.</p></div><a className="agents-create" href="#agent-builder">Create an agent <ArrowUpRight size={13}/></a></header>
  <div className="agents-grid">{agents.map(agent=>{const Icon=agent.icon;return <article className="agent-card" key={agent.name}><div className="agent-card-top"><span className="agent-icon"><Icon size={18}/></span><h2>{agent.name}</h2></div><p>{agent.description}</p><button className="agent-use" disabled={!chatAvailable} onClick={()=>onUsePrompt(agent.prompt)}>Use Agent <ArrowUpRight size={12}/></button></article>})}</div>
  <section className="agent-builder" id="agent-builder"><div className="agent-builder-head"><Workflow size={14}/> BUILD AND MANAGE YOUR PRIVATE AGENTS</div><StudioBuilder mode="agents"/></section>
 </main>;
}
