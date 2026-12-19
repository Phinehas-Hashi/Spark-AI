"use client";
import {useEffect,useMemo,useState} from "react";
import {EmailAuthProvider,GoogleAuthProvider,reauthenticateWithCredential,reauthenticateWithPopup} from "firebase/auth";
import {useRouter} from "next/navigation";
import {useSparkAuth} from "@/components/auth-provider";
import AuthScreen from "@/components/auth-screen";
import {getFirebaseAuth} from "@/lib/firebase/client";
import {ShieldCheck,LockKeyhole,ArrowRight} from "lucide-react";
import SparkMark from "@/components/spark-mark";
import AdminPortal from "@/components/admin-portal";
import FounderCenter from "@/components/founder-center";

type Role="founder"|"admin";
export default function PrivateAccessScreen(){
 const {user,loading}=useSparkAuth();
 const router=useRouter();
 const [role,setRole]=useState<Role|null>(null),[checking,setChecking]=useState(true),[password,setPassword]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[confirmed,setConfirmed]=useState(false);
 const providers=useMemo(()=>user?.providerData.map(p=>p.providerId)??[],[user]);
 const hasPassword=providers.includes("password"),hasGoogle=providers.includes("google.com");
 useEffect(()=>{let live=true;async function check(){if(!user){setChecking(false);return}setChecking(true);try{const token=await user.getIdToken();const r=await fetch("/api/admin/workspace?view=workspace",{headers:{Authorization:"Bearer "+token},cache:"no-store"});const d=await r.json();if(!r.ok||!["founder","admin"].includes(d.member?.role)){if(live){setError("This account does not have Founder or Administrator access.");setRole(null)}return}if(live)setRole(d.member.role as Role)}catch{if(live)setError("Privileged access could not be verified. Try again.")}finally{if(live)setChecking(false)}}void check();return()=>{live=false}},[user]);
 async function complete(google=false){if(!user)return;setBusy(true);setError("");try{if(google){await reauthenticateWithPopup(user,new GoogleAuthProvider())}else{if(!user.email||!password)throw new Error("Enter your account password to continue.");const credential=EmailAuthProvider.credential(user.email,password);await reauthenticateWithCredential(user,credential)}const token=await user.getIdToken(true);const r=await fetch("/api/admin/workspace?view=workspace",{headers:{Authorization:"Bearer "+token},cache:"no-store"});const d=await r.json();if(!r.ok||!["founder","admin"].includes(d.member?.role))throw new Error(d.error||"Your privileged workspace access could not be confirmed.");setRole(d.member.role as Role);setConfirmed(true)}catch(e){setError(e instanceof Error?e.message.replace("Firebase: ",""):"Identity confirmation failed.")}finally{setBusy(false)}}
 if(confirmed&&role==="founder")return <FounderCenter/>;
 if(confirmed&&role==="admin")return <AdminPortal/>;
 if(loading)return <main className="auth-shell"><div className="auth-loading">Checking secure identity…</div></main>;
 if(!user)return <AuthScreen/>;
 return <main className="auth-shell"><div className="auth-panel">
  <div className="auth-brand"><span className="brand-mark"><SparkMark size={19}/></span><span>spark<span>ai</span><small>PRIVATE ACCESS</small></span></div>
  <div className="auth-eyebrow">PRIVILEGED WORKSPACE GATE</div><h1>Confirm your identity.</h1>
  <p className="auth-subtitle">A second sign-in check is required to verify your {role==="founder"?"Founder":"Administrator"} account. Your role opens a dedicated workspace, separate from the User Portal.</p>
  {checking?<div className="auth-privacy">Verifying your workspace role…</div>:role?<>
   {confirmed?<><div className="auth-privacy" style={{marginBottom:18}}><ShieldCheck size={15} style={{display:"inline",verticalAlign:"middle",marginRight:7,color:"#d6ad63"}}/>{role.toUpperCase()} identity confirmed for {user.email}</div><p className="auth-subtitle">Your privileged identity has been confirmed. This account cannot enter the User Portal.</p></>:<>
    <div className="auth-privacy" style={{marginBottom:18}}><ShieldCheck size={15} style={{display:"inline",verticalAlign:"middle",marginRight:7,color:"#d6ad63"}}/>{role.toUpperCase()} role verified for {user.email}</div>
    {hasPassword&&<form className="auth-form" onSubmit={e=>{e.preventDefault();void complete(false)}}><label>Confirm account password</label><div className="auth-input"><LockKeyhole size={16}/><input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required placeholder="Enter your password"/></div><button className="auth-submit" disabled={busy}>{busy?"Verifying…":"Confirm identity"} <ArrowRight size={16}/></button></form>}
    {hasGoogle&&<button className="google-signin" disabled={busy} onClick={()=>void complete(true)}>{busy?"Verifying…":"Confirm with Google"}</button>}
    {!hasPassword&&!hasGoogle&&<p className="auth-error">No supported reauthentication provider is available for this account.</p>}
   </>}
  </>:<div className="auth-error" role="alert">{error||"Privileged access is unavailable."}</div>}
  {error&&role&&<p className="auth-error" role="alert">{error}</p>}
  <p className="auth-privacy">This is an additional identity confirmation, not a replacement for server-side role checks. Founder-only operations remain protected by the administration service.</p>
  <button className="auth-switch" onClick={async()=>{const {signOut}=await import("firebase/auth");await signOut(getFirebaseAuth());router.replace("/")}}>Sign out and return to standard login</button>
 </div></main>
}
