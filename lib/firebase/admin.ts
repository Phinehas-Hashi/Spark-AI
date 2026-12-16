import "server-only";
import { cert,getApps,initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
function adminAuth(){
 const projectId=process.env.FIREBASE_ADMIN_PROJECT_ID,clientEmail=process.env.FIREBASE_ADMIN_CLIENT_EMAIL,privateKey=process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g,"\n");
 if(!projectId||!clientEmail||!privateKey) throw new Error("Firebase Admin authentication is not configured.");
 const app=getApps().find(x=>x.name==="spark-ai-admin")??initializeApp({credential:cert({projectId,clientEmail,privateKey}),projectId},"spark-ai-admin");
 return getAuth(app);
}
export async function verifySparkFirebaseToken(token:string){
 if(!token||token.length>10000) throw new Error("UNAUTHENTICATED");
 try{return await adminAuth().verifyIdToken(token,true)}catch{throw new Error("UNAUTHENTICATED")}
}