import "server-only";
import {createRemoteJWKSet,jwtVerify} from "jose";
const projectId=process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID||"spark-stack-academy-ssa";
const issuer=`https://securetoken.google.com/${projectId}`;
const jwks=createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));
export async function verifySparkFirebaseToken(token:string){
 if(!token||token.length>10000)throw new Error("UNAUTHENTICATED");
 try{
  const {payload}=await jwtVerify(token,jwks,{issuer,audience:projectId,algorithms:["RS256"],clockTolerance:5});
  if(typeof payload.sub!=="string"||payload.sub.length<1||payload.sub.length>128)throw new Error("UNAUTHENTICATED");
  return {uid:payload.sub,email:typeof payload.email==="string"?payload.email:null,emailVerified:payload.email_verified===true,name:typeof payload.name==="string"?payload.name:null};
 }catch{throw new Error("UNAUTHENTICATED")}
}