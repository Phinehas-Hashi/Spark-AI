"use client";

import { useCallback, useEffect, useState } from "react";
import { useSparkAuth } from "@/components/auth-provider";
import { extractScannedPdfText } from "@/lib/knowledge/pdf-ocr";
import { embedTexts, KNOWLEDGE_EMBEDDING_MODEL } from "@/lib/knowledge/embeddings";
import { Activity, BookOpen, CheckCircle2, Clock3, Download, FileText, FolderOpen, Search, Trash2, UploadCloud, XCircle } from "lucide-react";

type KnowledgeDocument = {
  id: string;
  title: string;
  original_filename: string;
  mime_type: string;
  file_size_bytes: number;
  status: "uploaded" | "processing" | "ready" | "failed" | "deleting";
  chunk_count: number;
  extracted_characters: number;
  created_at: string;
  processed_at?: string | null;
  retention_expires_at?: string | null;
  error_message?: string | null;
};
type SearchResult = {
  chunk_id: string;
  document_id: string;
  document_title: string;
  original_filename: string;
  content: string;
  page_number: number | null;
  section_title: string | null;
  chunk_index: number;
  rank: number;
  match_type?: "keyword" | "semantic" | "hybrid";
};

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function KnowledgeBase({chatAvailable,onUsePrompt}:{chatAvailable:boolean;onUsePrompt:(prompt:string)=>void}) {
  const { user } = useSparkAuth();
  const [documents, setDocuments] = useState<KnowledgeDocument[]>([]);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [query, setQuery] = useState("");
  const [knowledgeQuestion,setKnowledgeQuestion]=useState("");
  const [semanticSearchEnabled,setSemanticSearchEnabled]=useState(false);
  const [ocrEnabled,setOcrEnabled]=useState(false);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [workingId, setWorkingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pendingDelete,setPendingDelete]=useState<KnowledgeDocument|null>(null);

  const token = useCallback(async () => user ? user.getIdToken() : "", [user]);

  const loadDocuments = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/knowledge", { headers: { Authorization: `Bearer ${await token()}` }, cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load your documents.");
      setDocuments(Array.isArray(data.documents) ? data.documents : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load your documents.");
    } finally {
      setLoading(false);
    }
  }, [user, token]);

  useEffect(() => { void loadDocuments(); }, [loadDocuments]);

  const upload = async (file?: File) => {
    if (!file || !user) return;
    setUploading(true); setError(""); setNotice(""); setResults([]);
    try {
      const form = new FormData();
      form.append("file", file);
      if (ocrEnabled && (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"))) {
        const ocrPages = await extractScannedPdfText(file, (message) => setNotice(message));
        if (ocrPages.length) form.append("ocrPages", JSON.stringify(ocrPages));
      }
      const response = await fetch("/api/knowledge", {
        method: "POST",
        headers: { Authorization: `Bearer ${await token()}` },
        body: form,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Document upload failed.");
      await loadDocuments();
      setNotice(`Added “${data.document?.title || file.name}”. Keyword search is available after processing. Optional semantic indexing is manual and downloads a local model on first use.${(file.type==="application/pdf"||file.name.toLowerCase().endsWith(".pdf"))&&!ocrEnabled?" Scanned pages were not OCR-processed.":""}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Document upload failed.");
      await loadDocuments();
    } finally {
      setUploading(false);
    }
  };

  const indexDocumentEmbeddings = async (documentId: string) => {
    let totalSaved = 0;
    let firstBatch = true;
    while (true) {
      const pendingResponse = await fetch("/api/knowledge/embeddings", {
        method: "POST",
        headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "pending", documentId }),
      });
      const pendingData = await pendingResponse.json();
      if (!pendingResponse.ok) throw new Error(pendingData.error || "Could not prepare semantic indexing.");
      const chunks = Array.isArray(pendingData.chunks) ? pendingData.chunks as Array<{ id: string; content: string }> : [];
      if (!chunks.length) break;
      if (firstBatch) {
        setNotice("Loading the free local embedding model. The first download may take a little while…");
        firstBatch = false;
      }
      const vectors = await embedTexts(chunks.map(chunk => chunk.content), (completed, total) => {
        setNotice(`Generating local semantic embeddings: ${totalSaved + completed} passages processed in this batch of ${total}…`);
      });
      for (let offset = 0; offset < chunks.length; offset += 25) {
        const batch = chunks.slice(offset, offset + 25).map((chunk, index) => ({
          chunkId: chunk.id,
          vector: vectors[offset + index],
        }));
        const saveResponse = await fetch("/api/knowledge/embeddings", {
          method: "POST",
          headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" },
          body: JSON.stringify({ action: "save", documentId, model: KNOWLEDGE_EMBEDDING_MODEL, embeddings: batch }),
        });
        const saveData = await saveResponse.json();
        if (!saveResponse.ok) throw new Error(saveData.error || "Could not save semantic embeddings.");
        totalSaved += Number(saveData.saved) || batch.length;
      }
      if (chunks.length < 100) break;
    }
    return totalSaved;
  };

  const reindexDocument = async (doc: KnowledgeDocument) => {
    if (!user || doc.status !== "ready") return;
    setWorkingId(doc.id); setError(""); setNotice(`Preparing semantic indexing for “${doc.title}”…`);
    try {
      const indexed = await indexDocumentEmbeddings(doc.id);
      setNotice(indexed
        ? `Semantic indexing complete: ${indexed} passages updated.`
        : "This document already has semantic embeddings.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Semantic indexing failed.");
    } finally {
      setWorkingId("");
    }
  };

  const search = async () => {
    if (!query.trim() || !user) return;
    setWorkingId("search"); setError(""); setNotice("");
    try {
      let embedding: number[] | undefined;
      if(semanticSearchEnabled){
        try {
          setNotice("Loading the local semantic model for hybrid search…");
          [embedding] = await embedTexts([query]);
        } catch {
          setNotice("Local semantic model is unavailable. Searching with keyword matching instead.");
        }
      }
      const response = await fetch("/api/knowledge/search", {
        method: "POST",
        headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" },
        body: JSON.stringify({ query, ...(embedding ? { embedding } : {}) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Knowledge search failed.");
      setResults(Array.isArray(data.results) ? data.results : []);
      if (!data.results?.length) setNotice("No matching passages found in ready documents.");
      else if (embedding) setNotice("Hybrid search completed using local semantic embeddings and keyword matching.");
      else setNotice("Keyword search completed. Semantic search remains off; enable it when you are ready to download the local model.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Knowledge search failed.");
    } finally {
      setWorkingId("");
    }
  };

  const remove = async (doc: KnowledgeDocument) => {
    if (!user) return;
    setPendingDelete(doc);
  };

  const confirmRemove = async () => {
    const doc=pendingDelete;
    if(!user||!doc)return;
    setWorkingId(doc.id); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/knowledge/${doc.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${await token()}` },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not delete this document.");
      setDocuments(current => current.filter(item => item.id !== doc.id));
      setResults(current => current.filter(item => item.document_id !== doc.id));
      setPendingDelete(null);
      setNotice("Document and indexed content deleted.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete this document.");
    } finally {
      setWorkingId("");
    }
  };

  const download = async (doc: KnowledgeDocument) => {
    if (!user) return;
    setWorkingId(doc.id); setError("");
    try {
      const response = await fetch(`/api/knowledge/${doc.id}`, { headers: { Authorization: `Bearer ${await token()}` } });
      const data = await response.json();
      if (!response.ok || typeof data.url !== "string") throw new Error(data.error || "Could not prepare a secure download.");
      window.open(data.url, "_blank", "noopener,noreferrer");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not download this document.");
    } finally {
      setWorkingId("");
    }
  };

  const updateRetention = async (doc: KnowledgeDocument, value: string) => {
    if (!user) return;
    setWorkingId(doc.id); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/knowledge/${doc.id}`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" },
        body: JSON.stringify({ retentionExpiresAt: value ? new Date(`${value}T23:59:59`).toISOString() : null }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update retention.");
      setDocuments(current => current.map(item => item.id === doc.id ? { ...item, retention_expires_at: data.document.retention_expires_at } : item));
      setNotice(value ? "Retention date saved. The configured retention service will enforce expiry." : "Retention date cleared. This document remains until you delete it.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update retention.");
    } finally {
      setWorkingId("");
    }
  };

  return (
    <div className="kb-page">
      <style jsx>{`
        .kb-page{width:min(100%,1120px);margin:0 auto;padding:40px 42px 32px;flex:1;color:#eeeae1}
        .kb-head{display:flex;justify-content:space-between;align-items:flex-start;gap:18px;margin-bottom:24px}
        .kb-head h1{font:700 clamp(34px,4vw,48px) Manrope,sans-serif;letter-spacing:-2px;margin:9px 0 7px}.kb-head h1 span{color:var(--gold)}
        .kb-head p{font-size:12px;line-height:1.7;color:#9294a0;max-width:580px;margin:0}
        .kb-upload{display:inline-flex;align-items:center;gap:9px;padding:11px 15px;border:1px solid #8a7047;border-radius:8px;background:#d6ad631a;color:#e7c781;font-size:10px;white-space:nowrap;cursor:pointer}
        .kb-upload input{display:none}.kb-upload:has(input:disabled){opacity:.55;cursor:wait}
        .kb-policy{padding:13px 16px;border:1px solid #3a3941;border-radius:9px;background:#15161c;color:#a4a3ac;font-size:10px;line-height:1.8;margin-bottom:18px}
        .kb-policy strong{color:#e2c17e}
        .kb-alert{padding:11px 13px;border-radius:8px;font-size:10px;line-height:1.6;margin-bottom:12px}
        .kb-error{border:1px solid #754b4b;background:#241819;color:#e7b4b4}.kb-notice{border:1px solid #51452f;background:#d6ad630d;color:#e4c989}
        .kb-search{display:flex;gap:9px;margin-bottom:22px}
        .kb-options{display:flex;gap:14px;flex-wrap:wrap;margin:0 0 14px;padding:10px 12px;border:1px solid #34343d;border-radius:8px;background:#14151b}.kb-options label{display:flex;align-items:center;gap:7px;color:#c9c4b8;font-size:10px}.kb-options input{accent-color:#d6ad63}.kb-options small{font-size:9px;color:#858794}
        .kb-search input{flex:1;min-width:0;padding:13px 14px;border:1px solid #34333c;border-radius:8px;background:#14151b;color:#eeeae1;outline:none;font:inherit;font-size:11px}
        .kb-search input:focus{border-color:#8a7047}.kb-search button{display:flex;align-items:center;gap:8px;padding:0 15px;border:1px solid #6f5b3a;border-radius:8px;background:#d6ad6317;color:#e4c47e;font-size:10px}
        .kb-section-head{display:flex;align-items:center;justify-content:space-between;margin:0 0 11px}
        .kb-section-head strong{font-size:10px;letter-spacing:1.2px;color:#c7c3bd}.kb-section-head span{font-size:9px;color:#858794}
        .kb-docs{display:flex;flex-direction:column;gap:9px}
        .kb-layout{display:grid;grid-template-columns:minmax(0,1fr) 285px;gap:16px;align-items:start}.kb-docs-wrap{min-width:0}
        .kb-chat-panel{padding:18px;border:1px solid #4a3e2e;border-radius:11px;background:linear-gradient(145deg,#1a191e,#111218);position:sticky;top:18px}.kb-chat-panel h2{font:650 14px Manrope,sans-serif;margin:0 0 7px;color:#eeeae1}.kb-chat-panel p{font-size:10px;color:#a3a1a9;line-height:1.7;margin:0 0 13px}.kb-chat-panel textarea{width:100%;min-height:105px;resize:vertical;padding:11px;border:1px solid #393842;border-radius:8px;background:#101116;color:#eeeae1;font:11px 'DM Sans',sans-serif;line-height:1.6;outline:none}.kb-chat-panel textarea:focus{border-color:#8a7047}.kb-chat-button{width:100%;margin-top:10px;padding:10px;border:1px solid #8a7047;border-radius:8px;background:#d6ad631a;color:#e7c781;font-size:10px;display:flex;align-items:center;justify-content:center;gap:8px}.kb-chat-button:disabled{opacity:.45;cursor:not-allowed}.kb-chat-status{margin-top:11px;padding:9px;border-radius:7px;background:#101116;color:#9294a0;font-size:9px;line-height:1.6}

        .kb-doc{padding:14px;border:1px solid #2e2f37;border-radius:10px;background:linear-gradient(110deg,#191a20,#121319)}
        .kb-doc-top{display:flex;align-items:flex-start;gap:11px}
        .kb-file-icon{width:36px;height:36px;display:grid;place-items:center;flex:none;border-radius:9px;background:#d6ad6314;color:#d9b66e}
        .kb-doc-copy{flex:1;min-width:0}.kb-doc-copy strong{display:block;font-size:11px;overflow-wrap:anywhere}.kb-doc-copy small{display:block;color:#858794;font-size:9px;margin-top:5px;line-height:1.6}
        .kb-status{display:inline-flex;align-items:center;gap:5px;font-size:8px;letter-spacing:.8px;color:#a6a6af;white-space:nowrap}
        .kb-status.ready{color:#a9c6a6}.kb-status.failed{color:#d79b9b}
        .kb-doc-actions{display:flex;align-items:center;gap:7px;margin-top:12px;padding-left:47px}
        .kb-doc-actions button{display:inline-flex;align-items:center;gap:6px;padding:7px 9px;border:1px solid #363640;border-radius:6px;background:#17181f;color:#bdbdc5;font-size:9px}
        .kb-doc-actions button:disabled{opacity:.45}.kb-doc-actions .danger{color:#d7a0a0;border-color:#593b3b}
        .kb-retention{display:flex;align-items:center;gap:7px;margin-left:auto;color:#858794;font-size:9px}
        .kb-retention input{max-width:132px;padding:6px;border:1px solid #363640;border-radius:6px;background:#121319;color:#aaa;font:inherit}
        .kb-results{display:flex;flex-direction:column;gap:9px;margin:0 0 24px}
        .kb-result{padding:14px;border:1px solid #36333a;border-radius:9px;background:#17171e}
        .kb-result-top{display:flex;justify-content:space-between;gap:10px;color:#e3c27e;font-size:10px}.kb-result small{color:#898a95;font-size:9px}
        .kb-result p{font-size:10px;line-height:1.8;color:#c1c0c5;margin:10px 0 0;white-space:pre-wrap}
        .kb-empty{padding:28px 18px;text-align:center;border:1px dashed #38343b;border-radius:10px;color:#9294a0;font-size:10px;line-height:1.8}
        @media(max-width:900px){.kb-layout{grid-template-columns:1fr}.kb-chat-panel{position:static;order:-1}}
        @media(max-width:760px){.kb-page{padding:29px 18px 22px}.kb-head{flex-direction:column}.kb-head p{max-width:310px}.kb-doc-actions{padding-left:0;flex-wrap:wrap}.kb-retention{width:100%;margin:3px 0 0}.kb-retention input{max-width:150px}.kb-search button{padding:0 11px}.kb-status{font-size:7px}}
      `}</style>
      <div className="kb-head">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" /> PRIVATE FILES & RETRIEVAL</div>
          <h1>Knowledge Base<span>.</span></h1>
          <p>Upload documents, index their text and search for relevant passages with source references. Files are private to your signed-in account.</p>
        </div>
        <label className="kb-upload">
          <UploadCloud size={15} /> {uploading ? "Uploading…" : "Upload document"}
          <input type="file" accept=".pdf,.docx,.txt,.md,.csv,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown,text/csv" disabled={uploading} onChange={event => { const file = event.target.files?.[0]; void upload(file); event.currentTarget.value = ""; }} />
        </label>
      </div>

      <div className="kb-policy"><strong>Private preview storage.</strong> PDF, DOCX, TXT, Markdown and CSV · 20 MB maximum per file. Files are stored in a private bucket; retrieval is owner-scoped. Keyword search works without downloading an AI model. OCR and semantic indexing are optional and run locally in your browser only when you enable them; their model assets may download on first use. Use Wi-Fi for those optional tasks.</div>
      {error && <div className="kb-alert kb-error" role="alert">{error}</div>}
      {notice && <div className="kb-alert kb-notice" role="status">{notice}</div>}

      <div className="kb-options">
       <label><input type="checkbox" checked={ocrEnabled} onChange={event=>setOcrEnabled(event.target.checked)}/> OCR scanned PDF pages <small>Optional · may download OCR language assets</small></label>
       <label><input type="checkbox" checked={semanticSearchEnabled} onChange={event=>setSemanticSearchEnabled(event.target.checked)}/> Enhanced semantic search <small>Optional · downloads local embedding model on first use</small></label>
      </div>
      <div className="kb-search">
        <input value={query} onChange={event => setQuery(event.target.value)} onKeyDown={event => { if (event.key === "Enter") void search(); }} placeholder="Search across your indexed documents…" aria-label="Search Knowledge Base" />
        <button onClick={() => void search()} disabled={workingId === "search" || query.trim().length < 2}><Search size={14}/>{workingId === "search" ? "Searching…" : "Search"}</button>
      </div>

      {results.length > 0 && <>
        <div className="kb-section-head"><strong>SEARCH RESULTS</strong><span>{results.length} matching passages</span></div>
        <div className="kb-results">
          {results.map(result => <article className="kb-result" key={result.chunk_id}>
            <div className="kb-result-top"><strong>{result.document_title}</strong><small>{result.page_number ? `Page ${result.page_number}` : `Section ${result.chunk_index + 1}`}</small></div>
            <small>{result.original_filename} · Source passage {result.chunk_index + 1}{result.match_type ? ` · ${result.match_type} match` : ""}</small>
            <p>{result.content}</p>
          </article>)}
        </div>
      </>}

      {pendingDelete&&<div className="spark-dialog-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)setPendingDelete(null);}}><section className="spark-confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="kb-delete-title"><div className="spark-dialog-icon"><Trash2 size={19}/></div><p className="spark-dialog-kicker">DOCUMENT REMOVAL</p><h2 id="kb-delete-title">Delete this document?</h2><p>“{pendingDelete.title}” and its stored file, extracted text and indexed passages will be permanently removed. This cannot be undone.</p><div className="spark-dialog-actions"><button className="spark-dialog-secondary" onClick={()=>setPendingDelete(null)}>Keep document</button><button className="spark-dialog-danger" onClick={()=>void confirmRemove()} disabled={workingId===pendingDelete.id}>{workingId===pendingDelete.id?"Deleting…":"Delete document"}</button></div></section></div>}
      <div className="kb-layout"><section className="kb-docs-wrap">
      <div className="kb-section-head"><strong>YOUR DOCUMENTS</strong><span>{documents.length} / 100 stored</span></div>
      <div className="kb-docs">
        {loading ? <div className="kb-empty"><Activity size={18}/> Loading your private documents…</div> : documents.length === 0 ? (
          <div className="kb-empty"><FolderOpen size={22}/><br/>No documents yet. Upload a PDF, Word document, text file, Markdown file or CSV to start building your Knowledge Base.</div>
        ) : documents.map(doc => (
          <article className="kb-doc" key={doc.id}>
            <div className="kb-doc-top">
              <span className="kb-file-icon"><FileText size={18}/></span>
              <div className="kb-doc-copy">
                <strong>{doc.title}</strong>
                <small>{doc.original_filename} · {formatSize(doc.file_size_bytes)} · {doc.chunk_count} passages · Added {new Date(doc.created_at).toLocaleDateString()}</small>
                {doc.status === "failed" && doc.error_message && <small className="kb-status failed">{doc.error_message}</small>}
              </div>
              <span className={`kb-status ${doc.status === "ready" ? "ready" : doc.status === "failed" ? "failed" : ""}`}>
                {doc.status === "ready" ? <CheckCircle2 size={12}/> : doc.status === "failed" ? <XCircle size={12}/> : <Clock3 size={12}/>}
                {doc.status.toUpperCase()}
              </span>
            </div>
            <div className="kb-doc-actions">
              <button onClick={() => void reindexDocument(doc)} disabled={workingId === doc.id || doc.status !== "ready"}><Activity size={12}/> Build semantic index</button>
              <button onClick={() => void download(doc)} disabled={workingId === doc.id}><Download size={12}/> Download</button>
              <button className="danger" onClick={() => void remove(doc)} disabled={workingId === doc.id}><Trash2 size={12}/> Delete</button>
              <label className="kb-retention"> <BookOpen size={12}/> Retention date
                <input type="date" min={new Date().toISOString().slice(0,10)} max={new Date(Date.now()+730*86400000).toISOString().slice(0,10)} value={doc.retention_expires_at ? new Date(doc.retention_expires_at).toISOString().slice(0,10) : ""} onChange={event => void updateRetention(doc, event.target.value)} aria-label={`Retention date for ${doc.title}`}/>
              </label>
            </div>
          </article>
        ))}
      </div>
      </section>
      <aside className="kb-chat-panel">
       <div className="eyebrow"><span className="eyebrow-line"/> SOURCE-GROUNDED CHAT</div>
       <h2>Chat with your Knowledge Base</h2>
       <p>Ask a question and Spark AI will search your private documents, retrieve relevant passages and use them as source material in a new conversation.</p>
       <textarea value={knowledgeQuestion} onChange={event=>setKnowledgeQuestion(event.target.value)} maxLength={500} placeholder="Ask about your saved documents…" aria-label="Knowledge Base chat question"/>
       <button className="kb-chat-button" disabled={!chatAvailable||knowledgeQuestion.trim().length<2} onClick={()=>onUsePrompt(knowledgeQuestion.trim())}>Start Knowledge Chat <BookOpen size={13}/></button>
       <div className="kb-chat-status">{chatAvailable?"Your question will be matched against your private indexed documents. Source titles and page references are included when available.":"Chat is paused while preview safeguards are being completed. You can prepare your question here."}</div>
      </aside>
     </div>
    </div>
  );
}
