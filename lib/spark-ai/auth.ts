import "server-only";
import { verifySparkFirebaseToken } from "@/lib/firebase/admin";
export async function requireSparkUser(request:Request){
 const match=/^Bearer ([A-Za-z0-9._~-]+)$/.exec(request.headers.get("authorization")??"");
 if(!match) throw new Error("UNAUTHENTICATED");
 const identity=await verifySparkFirebaseToken(match[1]);
 return {uid:identity.uid,email:typeof identity.email==="string"?identity.email:null,emailVerified:identity.emailVerified===true,name:typeof identity.name==="string"?identity.name:null};
}
export function authErrorResponse(error:unknown){
 if(error instanceof Error&&error.message==="UNAUTHENTICATED") return Response.json({error:"Your session has expired. Sign in again."},{status:401});
 return Response.json({error:"Spark AI could not complete this request."},{status:500});
}