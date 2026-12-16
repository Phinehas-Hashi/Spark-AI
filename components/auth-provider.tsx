"use client";
import {createContext,useContext,useEffect,useMemo,useState} from "react";
import type {User} from "firebase/auth";
import {onAuthStateChanged} from "firebase/auth";
import {getFirebaseAuth} from "@/lib/firebase/client";
type AuthValue={user:User|null;loading:boolean;configurationError:string|null};
const AuthContext=createContext<AuthValue>({user:null,loading:true,configurationError:null});
export function AuthProvider({children}:{children:React.ReactNode}){
 const [user,setUser]=useState<User|null>(null),[loading,setLoading]=useState(true),[configurationError,setConfigurationError]=useState<string|null>(null);
 useEffect(()=>{try{return onAuthStateChanged(getFirebaseAuth(),next=>{setUser(next);setLoading(false)})}catch(e){setConfigurationError(e instanceof Error?e.message:"Firebase is not configured.");setLoading(false)}},[]);
 const value=useMemo(()=>({user,loading,configurationError}),[user,loading,configurationError]);
 return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export function useSparkAuth(){return useContext(AuthContext)}
