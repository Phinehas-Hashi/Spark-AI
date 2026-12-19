import {requireSparkUser,authErrorResponse} from "@/lib/spark-ai/auth";
import {callSparkData} from "@/lib/supabase/server";
export const runtime="nodejs";
export async function GET(request:Request){
 try{await requireSparkUser(request);const result=await callSparkData(request.headers.get("authorization"),{action:"list_saved_items"});return Response.json(result.data,{status:result.status,headers:{"Cache-Control":"private,no-store"}})}
 catch(error){return authErrorResponse(error)}
}
export async function POST(request:Request){
 try{
  await requireSparkUser(request);
  const raw=await request.text();if(raw.length>14000)return Response.json({error:"Saved item request is too large."},{status:413});
  let body:Record<string,unknown>;try{body=JSON.parse(raw)}catch{return Response.json({error:"Invalid JSON."},{status:400})}
  const result=await callSparkData(request.headers.get("authorization"),{...body,action:"save_saved_item"});
  return Response.json(result.data,{status:result.status,headers:{"Cache-Control":"private,no-store"}});
 }catch(error){return authErrorResponse(error)}
}
export async function PUT(request:Request){
 try{
  await requireSparkUser(request);
  const raw=await request.text();if(raw.length>1000)return Response.json({error:"Saved item update is too large."},{status:413});
  let body:Record<string,unknown>;try{body=JSON.parse(raw)}catch{return Response.json({error:"Invalid JSON."},{status:400})}
  const result=await callSparkData(request.headers.get("authorization"),{...body,action:"update_saved_item"});
  return Response.json(result.data,{status:result.status});
 }catch(error){return authErrorResponse(error)}
}
export async function DELETE(request:Request){
 try{
  await requireSparkUser(request);
  const id=new URL(request.url).searchParams.get("id")||"";
  const result=await callSparkData(request.headers.get("authorization"),{action:"delete_saved_item",id});
  return Response.json(result.data,{status:result.status});
 }catch(error){return authErrorResponse(error)}
}
