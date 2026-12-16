"use client";

import {useState} from "react";
import {useSparkAuth} from "@/components/auth-provider";
import {Activity,CheckCircle2,LockKeyhole,PlayCircle,ShieldAlert,ShieldCheck,XCircle} from "lucide-react";

type Check={id:string;label:string;passed:boolean;expected:string;actual:string};
type Report={suite:string;mode:string;checks:Check[];passed:number;failed:number;total:number;executionInvoked:boolean;externalCalls:number;modelCalls:number;writesPerformed:number;toolsRemainDisabled:boolean};
export default function SecurityLab(){
 const {user}=useSparkAuth();const [report,setReport]=useState<Report|null>(null);const [busy,setBusy]=useState(false);const [error,setError]=useState("");
 async function run(){
  if(!user)return;setBusy(true);setError("");
  try{const token=await user.getIdToken();const response=await fetch("/api/studio/security-tests",{method:"POST",headers:{Authorization:`Bearer ${token}`},cache:"no-store"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Security checks could not run.");setReport(data);}
  catch(e){setError(e instanceof Error?e.message:"Security checks could not run.");}
  finally{setBusy(false);}
 }
 return <div className="security-page"><style jsx>{`
 .security-page{width:min(100%,1120px);margin:0 auto;padding:42px 42px 36px;flex:1;color:#eeeae1}.head{display:flex;justify-content:space-between;gap:18px;margin-bottom:24px}.head h1{font:700 clamp(34px,4vw,48px) Manrope,sans-serif;letter-spacing:-2px;margin:10px 0 7px}.head h1 span{color:var(--gold)}.head p{font-size:12px;color:#9294a0;line-height:1.7;margin:0;max-width:680px}.run{display:flex;align-items:center;gap:8px;padding:10px 13px;border:1px solid #a9874e;border-radius:8px;background:linear-gradient(120deg,#e2c17e,#ad8444);color:#17130d;font-size:10px;font-weight:700;height:38px;white-space:nowrap}.run:disabled{opacity:.55}.policy{display:flex;gap:11px;padding:14px 15px;margin-bottom:16px;border:1px solid #4b412e;border-radius:9px;background:#d6ad630b;color:#b8ad99;font-size:10px;line-height:1.75}.policy svg{flex:none;color:var(--gold)}.stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:16px}.stat{padding:15px;border:1px solid #302f37;border-radius:10px;background:#15161c}.stat small{display:block;color:#9294a0;font-size:8px;letter-spacing:1px;margin-bottom:8px}.stat strong{font:700 22px Manrope,sans-serif;color:#eeeae1}.results{display:flex;flex-direction:column;gap:8px}.item{display:flex;align-items:center;gap:12px;padding:13px 14px;border:1px solid #302f37;border-radius:9px;background:linear-gradient(120deg,#191a20,#13141a)}.item svg{flex:none}.item-copy{min-width:0;flex:1}.item-copy strong{display:block;font-size:11px;font-weight:600}.item-copy small{display:block;margin-top:5px;color:#9294a0;font-size:9px;overflow-wrap:anywhere}.pass{color:#9ac7a1}.fail{color:#d99a9a}.empty,.error{padding:16px;border-radius:9px;font-size:10px;line-height:1.7}.empty{border:1px dashed #38343b;color:#9294a0}.error{border:1px solid #754b4b;background:#241819;color:#e7b4b4;margin-bottom:12px}.footer{margin-top:14px;color:#898b96;font-size:9px;line-height:1.7}@media(max-width:760px){.security-page{padding:30px 18px 22px}.head{align-items:flex-start;flex-direction:column}.stats{grid-template-columns:repeat(2,minmax(0,1fr))}.run{height:36px}}
 `}</style>
 <div className="head"><div><div className="eyebrow"><span className="eyebrow-line"/> ISOLATED POLICY TEST HARNESS</div><h1>Sandbox &amp; Security<span>.</span></h1><p>Run deterministic authorization tests against synthetic tool definitions and inputs. This is a policy simulator, not an execution sandbox.</p></div><button className="run" onClick={()=>void run()} disabled={busy}><PlayCircle size={14}/>{busy?"Running checks…":"Run security checks"}</button></div>
 <div className="policy"><ShieldCheck size={17}/><span><strong>Dry-run only.</strong> Tests use in-memory fixtures. They do not read or write user records, execute generated code, call models, access connectors, or invoke registered tools. A passing policy test does not enable a tool.</span></div>
 {error&&<div className="error" role="alert">{error}</div>}
 {report&&<><div className="stats"><div className="stat"><small>CHECKS PASSED</small><strong>{report.passed}/{report.total}</strong></div><div className="stat"><small>CHECKS FAILED</small><strong>{report.failed}</strong></div><div className="stat"><small>MODEL / EXTERNAL CALLS</small><strong>{report.modelCalls+report.externalCalls}</strong></div><div className="stat"><small>DATA WRITES</small><strong>{report.writesPerformed}</strong></div></div>
 <div className="results">{report.checks.map(item=><article className="item" key={item.id}>{item.passed?<CheckCircle2 className="pass" size={17}/>:<XCircle className="fail" size={17}/>}<div className="item-copy"><strong>{item.label}</strong><small>Expected: {item.expected} · Actual: {item.actual}</small></div><span className={item.passed?"pass":"fail"}>{item.passed?"PASS":"FAIL"}</span></article>)}</div>
 <p className="footer">Report: {report.suite} · {report.mode}. Execution invoked: {String(report.executionInvoked)} · Tools remain disabled: {String(report.toolsRemainDisabled)}.</p></>}
 {!report&&!busy&&<div className="empty"><ShieldAlert size={16} style={{display:"inline",verticalAlign:"middle",marginRight:7}}/>No test report yet. Run the suite to check default-deny, owner isolation, approval gates, least-privilege scopes and typed input validation.</div>}
 </div>;
}
