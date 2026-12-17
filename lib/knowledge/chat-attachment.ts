"use client";
export type ChatAttachment={name:string;mimeType:string;size:number;text:string};
const MAX_FILE_BYTES=5*1024*1024,MAX_PDF_PAGES=20,MAX_EXTRACTED_CHARACTERS=9000;
export async function extractChatAttachment(file:File):Promise<ChatAttachment>{
 if(file.size>MAX_FILE_BYTES)throw new Error("Chat attachments must be 5 MB or smaller.");
 const extension=file.name.toLowerCase().split(".").pop()||"";let text="";
 if(["txt","md","csv"].includes(extension)||file.type.startsWith("text/"))text=await file.text();
 else if(extension==="pdf"||file.type==="application/pdf"){
  const pdfjs=await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc=new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs",import.meta.url).toString();
  const bytes=new Uint8Array(await file.arrayBuffer()),pdf=await pdfjs.getDocument({data:bytes,useSystemFonts:true}).promise;
  try{
   if(pdf.numPages>MAX_PDF_PAGES)throw new Error(`This PDF has ${pdf.numPages} pages. Chat attachments currently support up to ${MAX_PDF_PAGES} pages.`);
   const pages:string[]=[];
   for(let pageNumber=1;pageNumber<=pdf.numPages;pageNumber+=1){const page=await pdf.getPage(pageNumber),content=await page.getTextContent();pages.push(content.items.map(item=>"str"in item&&typeof item.str==="string"?item.str:"").join(" "));page.cleanup();}
   text=pages.join("\n\n");
  }finally{await pdf.destroy();}
 }else throw new Error("Supported chat attachments are PDF, TXT, Markdown and CSV files.");
 text=text.replace(/\u0000/g,"").replace(/\r\n?/g,"\n").trim();
 if(!text)throw new Error("No selectable text was found. Scanned PDFs can be added to your Knowledge Base for OCR.");
 if(text.length>MAX_EXTRACTED_CHARACTERS)throw new Error("The extracted text exceeds the 9,000-character chat attachment limit. Add the document to your Knowledge Base instead.");
 return {name:file.name,mimeType:file.type||"application/octet-stream",size:file.size,text};
}
