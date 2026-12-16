"use client";
import {useState} from "react";
import {createUserWithEmailAndPassword,GoogleAuthProvider,signInWithEmailAndPassword,signInWithPopup} from "firebase/auth";
import {getFirebaseAuth} from "@/lib/firebase/client";
import {Sparkles,Mail,LockKeyhole,ArrowRight} from "lucide-react";
export default function AuthScreen(){
 const [mode,setMode]=useState<"signin"|"signup">("signin"),[email,setEmail]=useState(""),[password,setPassword]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function submit(e:React.FormEvent){e.preventDefault();setBusy(true);setError("");try{const auth=getFirebaseAuth();if(mode==="signup")await createUserWithEmailAndPassword(auth,email.trim(),password);else await signInWithEmailAndPassword(auth,email.trim(),password)}catch(e){setError(e instanceof Error?e.message.replace("Firebase: ",""):"Unable to sign in.")}finally{setBusy(false)}}
 async function google(){setBusy(true);setError("");try{await signInWithPopup(getFirebaseAuth(),new GoogleAuthProvider())}catch(e){setError(e instanceof Error?e.message.replace("Firebase: ",""):"Google sign-in failed.")}finally{setBusy(false)}}
 return <main className="auth-shell"><div className="auth-panel">
 <div className="auth-brand"><span className="brand-mark"><Sparkles size={19}/></span><span>spark<span>ai</span><small>BY SPARK STACK</small></span></div>
 <div className="auth-eyebrow">YOUR INTELLIGENT WORKSPACE</div><h1>{mode==="signin"?"Welcome back.":"Create your workspace."}</h1><p className="auth-subtitle">Sign in with your Spark Stack account to continue.</p>
 <form onSubmit={submit} className="auth-form"><label>Email address</label><div className="auth-input"><Mail size={16}/><input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="you@example.com"/></div>
 <label>Password</label><div className="auth-input"><LockKeyhole size={16}/><input type="password" autoComplete={mode==="signin"?"current-password":"new-password"} value={password} onChange={e=>setPassword(e.target.value)} minLength={6} required placeholder="At least 6 characters"/></div>
 {error&&<p className="auth-error" role="alert">{error}</p>}<button className="auth-submit" disabled={busy}>{busy?"Please wait…":mode==="signin"?"Sign in":"Create account"} <ArrowRight size={16}/></button></form>
 <div className="auth-divider"><span/>OR<span/></div><button className="google-signin" onClick={google} disabled={busy}>Continue with Google</button>
 <p className="auth-switch">{mode==="signin"?"New to Spark AI?":"Already have an account?"} <button onClick={()=>{setMode(mode==="signin"?"signup":"signin");setError("")}}>{mode==="signin"?"Create account":"Sign in"}</button></p>
 <p className="auth-privacy">Your account uses Spark Stack&apos;s existing Firebase identity service. Spark AI conversations are stored separately from Academy records.</p>
 </div></main>
}