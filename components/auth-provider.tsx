"use client";
import {createContext,useContext,useEffect,useMemo,useState} from "react";
import type {User} from "firebase/auth";
import {onAuthStateChanged} from "firebase/auth";
import {getFirebaseAuth} from "@/lib/firebase/client";
type AuthValue={user:User|null;loading:boolean;configurationError:string|null};
const AuthContext=createContext<AuthValue>({user:null,loading:true,configurationError:null});
export function AuthProvider({children}:{children:React.ReactNode}){
 const [user,setUser]=useState<User|null>(null),[loading,setLoading]=useState(true),[configurationError,setConfigurationError]=useState<string|null>(null);
 useEffect(()=>{
  let active=true,revision=0;
  let unsubscribe:(()=>void)|undefined;
  try{
   unsubscribe=onAuthStateChanged(getFirebaseAuth(),next=>{
    const current=++revision;
    if(!active)return;
    setUser(next);
    setConfigurationError(null);
    if(!next){setLoading(false);return;}
    setLoading(true);
    void (async()=>{
     try{
      const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
      const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      if(!url||!key)throw new Error("Spark AI workspace access is not configured.");
      const token=await next.getIdToken();
      const baseUrl=url.endsWith("/")?url.slice(0,-1):url;
      const response=await fetch(`${baseUrl}/functions/v1/spark-ai-data`,{
       method:"POST",
       headers:{apikey:key,Authorization:`Bearer ${token}`,"Content-Type":"application/json"},
       body:JSON.stringify({action:"ensure_workspace_member"}),
       cache:"no-store"
      });
      let data:Record<string,unknown>={};
      try{const parsed=await response.json();if(parsed&&typeof parsed==="object")data=parsed as Record<string,unknown>}catch{}
      if(!response.ok)throw new Error(typeof data.error==="string"?data.error:"Workspace membership could not be verified.");
     }catch(error){
      if(active&&current===revision)setConfigurationError(error instanceof Error?error.message:"Workspace membership could not be verified.");
     }finally{
      if(active&&current===revision)setLoading(false);
     }
    })();
   });
  }catch(error){
   setConfigurationError(error instanceof Error?error.message:"Firebase is not configured.");
   setLoading(false);
  }
  return()=>{active=false;revision++;unsubscribe?.()};
 },[]);
 const value=useMemo(()=>({user,loading,configurationError}),[user,loading,configurationError]);
 return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export function useSparkAuth(){return useContext(AuthContext)}
