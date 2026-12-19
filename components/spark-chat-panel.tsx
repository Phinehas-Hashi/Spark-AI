"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { ArrowUp, Bot, FileText, Menu, Mic, Paperclip, Plus, Square, X } from "lucide-react";
import { useSparkAuth } from "@/components/auth-provider";
import { extractChatAttachment, type ChatAttachment } from "@/lib/knowledge/chat-attachment";
import { DEFAULT_FREE_CHAT_MODEL, GROQ_MODEL_ID } from "@/lib/spark-ai/models";
import SparkMarkdown from "@/components/spark-markdown";

type Portal = "user" | "admin" | "founder";
type Conversation = { id: string; title: string; updated_at?: string; last_message_at?: string };

export default function SparkChatPanel({ portal, initialConversationId, onConversationChange }: { portal: Portal; initialConversationId?: string | null; onConversationChange?: (id: string) => void }) {
  const { user } = useSparkAuth();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [model, setModel] = useState(DEFAULT_FREE_CHAT_MODEL);
  const [chatEnabled, setChatEnabled] = useState(false);
  const [chatMessage, setChatMessage] = useState("Checking Spark AI…");
  const [loading, setLoading] = useState(true);
  const [attachment, setAttachment] = useState<ChatAttachment | null>(null);
  const [attachmentBusy, setAttachmentBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [voiceActive, setVoiceActive] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState("");
  const feedRef = useRef<HTMLDivElement>(null);

  const transport = useMemo(() => new DefaultChatTransport({
    api: "/api/chat",
    headers: async () => ({ Authorization: user ? `Bearer ${await user.getIdToken()}` : "" }),
    body: () => ({ conversationId, model, portal }),
  }), [user, conversationId, model, portal]);
  const { messages, sendMessage, setMessages, status, error, stop } = useChat({ transport });

  const loadConversation = useCallback(async (id: string, token: string) => {
    const response = await fetch(`/api/conversations/${id}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not open this conversation.");
    setConversationId(id);
    onConversationChange?.(id);
    setMessages((data.messages ?? []).map((item: { id: string; role: "user" | "assistant"; content: string }) => ({
      id: item.id, role: item.role, parts: [{ type: "text" as const, text: item.content }],
    })));
  }, [setMessages, onConversationChange]);

  const refreshConversations = useCallback(async (token: string) => {
    const response = await fetch("/api/conversations", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load conversation history.");
    const items: Conversation[] = Array.isArray(data.conversations) ? data.conversations : [];
    setConversations(items);
    return items;
  }, []);

  useEffect(() => {
    if (!user) return;
    let live = true;
    async function initialize() {
      setLoading(true);
      try {
        const token = await user!.getIdToken();
        const [items, statusResponse, modelsResponse] = await Promise.all([
          refreshConversations(token),
          fetch("/api/chat/status", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }),
          fetch("/api/models", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }),
        ]);
        const statusData = await statusResponse.json();
        const modelData = await modelsResponse.json();
        if (!statusResponse.ok) throw new Error(statusData.error || "Chat status could not be checked.");
        if (!modelsResponse.ok) throw new Error(modelData.error || "Approved models could not be loaded.");
        if (!live) return;
        setChatEnabled(statusData.chatEnabled === true);
        setChatMessage(statusData.message || "Spark AI is ready.");
        const available = (modelData.models || []).find((item: { id: string; priceStatus: string }) => item.id === GROQ_MODEL_ID && item.priceStatus === "available-free-tier");
        if (available) setModel(available.id);
        let current = initialConversationId ? (items.find(item => item.id === initialConversationId) || { id: initialConversationId, title: "Conversation" }) : items[0];
        if (!current) {
          const created = await fetch("/api/conversations", {
            method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
            body: JSON.stringify({ title: "New conversation" }),
          });
          const createdData = await created.json();
          if (!created.ok || !createdData.conversation) throw new Error(createdData.error || "Could not start a conversation.");
          current = createdData.conversation;
          if (live) setConversations([current]);
        }
        if (live) await loadConversation(current.id, token);
      } catch (e) {
        if (live) setNotice(e instanceof Error ? e.message : "Spark AI could not load this workspace.");
      } finally {
        if (live) setLoading(false);
      }
    }
    void initialize();
    return () => { live = false; };
  }, [user, refreshConversations, loadConversation, initialConversationId]);

  useEffect(() => {
    feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, status]);

  const newConversation = async () => {
    if (!user) return;
    stop();
    setMessages([]);
    setDraft("");
    setAttachment(null);
    setNotice("");
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/conversations", {
        method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ title: "New conversation" }),
      });
      const data = await response.json();
      if (!response.ok || !data.conversation) throw new Error(data.error || "Could not create a new conversation.");
      setConversationId(data.conversation.id);
      onConversationChange?.(data.conversation.id);
      setConversations(current => [data.conversation, ...current]);
      setHistoryOpen(false);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Could not create a new conversation.");
    }
  };

  const send = () => {
    const text = draft.trim();
    if ((!text && !attachment) || !conversationId || status !== "ready" || !chatEnabled) return;
    const content = attachment ? `${text}${text ? "\n\n" : ""}[Attached file: ${attachment.name}]\n${attachment.text}` : text;
    if (content.length > 12000) { setNotice("This message exceeds the 12,000-character limit. Shorten it or attach a smaller document."); return; }
    void sendMessage({ text: content });
    setDraft("");
    setAttachment(null);
    setNotice("");
  };

  const startVoice = () => {
    type RecognitionResult = { results: ArrayLike<ArrayLike<{ transcript: string }>>; resultIndex: number };
    type Recognition = { lang: string; interimResults: boolean; continuous: boolean; onresult: ((event: RecognitionResult) => void) | null; onerror: ((event: { error: string }) => void) | null; onend: (() => void) | null; start: () => void; stop: () => void };
    const speech = window as Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
    const Constructor = speech.SpeechRecognition || speech.webkitSpeechRecognition;
    if (!Constructor) { setVoiceNotice("Voice-to-text is not supported in this browser. You can type your message instead."); return; }
    const recognition = new Constructor();
    recognition.lang = "en-US";
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onresult = event => {
      const transcript = Array.from(event.results).slice(event.resultIndex).map(result => result[0]?.transcript || "").join(" ").trim();
      if (transcript) setDraft(value => value ? value + " " + transcript : transcript);
    };
    recognition.onerror = event => { setVoiceNotice(event.error === "not-allowed" ? "Microphone permission was not granted." : "Voice input stopped. Try again or type your message."); setVoiceActive(false); };
    recognition.onend = () => setVoiceActive(false);
    try { recognition.start(); setVoiceActive(true); setVoiceNotice(""); }
    catch { setVoiceActive(false); setVoiceNotice("Voice-to-text could not start. Check microphone access."); }
  };

  const chooseAttachment = async (file?: File) => {
    if (!file) return;
    setAttachmentBusy(true);
    setNotice("");
    try { setAttachment(await extractChatAttachment(file)); }
    catch (e) { setNotice(e instanceof Error ? e.message : "This attachment could not be read."); }
    finally { setAttachmentBusy(false); }
  };

  const openConversation = async (item: Conversation) => {
    if (!user) return;
    try {
      stop();
      await loadConversation(item.id, await user.getIdToken());
      setHistoryOpen(false);
    } catch (e) { setNotice(e instanceof Error ? e.message : "Could not open this conversation."); }
  };

  return (
    <section className="spark-chat-shell">
      <style jsx>{`
        .spark-chat-shell{height:calc(100dvh - 118px);min-height:480px;max-height:980px;display:flex;position:relative;overflow:hidden;border:1px solid #2c2d35;border-radius:18px;background:#101116;color:#eeeae1}
        .chat-history{width:270px;flex:none;border-right:1px solid #292a32;background:#121319;display:flex;flex-direction:column;min-width:0}
        .history-head{padding:18px 15px 14px;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #292a32}
        .history-title{font-size:12px;font-weight:750;letter-spacing:.3px}.history-list{padding:10px;overflow:auto;min-height:0;flex:1}
        .history-item{display:block;width:100%;text-align:left;border:1px solid transparent;background:transparent;color:#b9b8bf;padding:11px;border-radius:10px;margin-bottom:5px;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        .history-item.active,.history-item:hover{background:#202027;border-color:#37333a;color:#f1dfb8}
        .chat-main{display:flex;flex:1;min-width:0;flex-direction:column}
        .chat-head{height:58px;flex:none;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 20px;border-bottom:1px solid #292a32;background:#121319}
        .chat-identity{display:flex;align-items:center;gap:10px;min-width:0}.chat-avatar{width:34px;height:34px;display:grid;place-items:center;border-radius:11px;background:#d6ad6315;border:1px solid #695638;color:#e7c77f}
        .chat-identity strong{display:block;font-size:12px}.chat-identity small{display:block;color:#8f919c;font-size:9px;margin-top:3px}
        .chat-head-actions{display:flex;align-items:center;gap:8px}.chat-model{max-width:180px;background:#1a1b22;color:#d9c18d;border:1px solid #3a342b;border-radius:8px;padding:7px;font-size:10px}
        .chat-feed{flex:1;min-height:0;overflow-y:auto;padding:22px clamp(14px,4vw,54px);display:flex;flex-direction:column;gap:16px;overscroll-behavior:contain}
        .chat-empty{margin:auto;max-width:520px;text-align:center;padding:28px 18px}.chat-empty-icon{width:54px;height:54px;margin:0 auto 17px;border-radius:18px;border:1px solid #6a5736;background:#d6ad6312;display:grid;place-items:center;color:#e6c77f}
        .chat-empty h2{font-size:22px;letter-spacing:-.7px;margin:0 0 8px}.chat-empty p{font-size:12px;color:#999ba5;line-height:1.7;margin:0}
        .bubble-row{display:flex;flex-direction:column;max-width:min(82%,720px);gap:5px}.bubble-row.user{align-self:flex-end;align-items:flex-end}.bubble-row.assistant{align-self:flex-start;align-items:flex-start}
        .bubble-label{font-size:8px;letter-spacing:1.3px;color:#838590;padding:0 5px}.bubble{padding:12px 15px;border-radius:16px;font-size:13px;line-height:1.7;white-space:pre-wrap;overflow-wrap:anywhere}
        .bubble-row.user .bubble{background:#30291f;border:1px solid #5a4930;color:#f0dfbd;border-bottom-right-radius:5px}
        .bubble-row.assistant .bubble{background:#1b1c23;border:1px solid #30313a;color:#e9e7e1;border-bottom-left-radius:5px}
        .bubble p{margin:0 0 9px}.bubble p:last-child{margin-bottom:0}
        .chat-pending{align-self:flex-start;color:#b8a06e;font-size:11px;padding:6px 10px}
        .chat-notice{margin:0 20px 10px;border:1px solid #654b38;background:#241d18;color:#e7c69a;border-radius:9px;padding:9px 12px;font-size:10px}
        .chat-composer-wrap{padding:10px clamp(12px,3vw,36px) 16px;background:linear-gradient(180deg,transparent,#101116 18%)}
        .chat-attachment{display:flex;align-items:center;gap:8px;margin:0 auto 8px;max-width:820px;padding:8px 11px;border:1px solid #51452f;border-radius:9px;color:#e2c27c;font-size:10px}
        .chat-composer{max-width:900px;margin:auto;border:1px solid #393943;border-radius:16px;background:#1a1b22;box-shadow:0 8px 28px #0005;padding:10px 12px 8px}
        .chat-composer textarea{display:block;width:100%;resize:none;max-height:160px;min-height:48px;background:transparent;border:0;outline:0;color:#f1eee8;font-family:inherit;font-size:13px;line-height:1.6;padding:5px 4px}
        .chat-composer textarea::placeholder{color:#777985}.composer-bottom{display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:7px}
        .composer-tools{display:flex;align-items:center;gap:5px}.chat-tool{height:34px;min-width:34px;display:inline-flex;align-items:center;justify-content:center;gap:6px;border:1px solid transparent;border-radius:9px;background:transparent;color:#aaaab3;padding:0 9px;font-size:10px}
        .chat-tool:hover{background:#272830;color:#e5c77f}.send-button{width:37px;height:37px;border:0;border-radius:12px;background:#d6ad63;color:#17130c;display:grid;place-items:center}
        .send-button:disabled{opacity:.35}.chat-footnote{max-width:900px;margin:7px auto 0;text-align:center;color:#71737e;font-size:9px}
        .mobile-history{display:none}.history-scrim{display:none}
        @media(max-width:760px){.spark-chat-shell{height:calc(100dvh - 96px);min-height:430px;border-radius:12px}.chat-history{position:absolute;z-index:5;inset:0 auto 0 0;width:min(82vw,290px);transform:translateX(-102%);transition:transform .2s ease;box-shadow:14px 0 38px #0008}.chat-history.open{transform:translateX(0)}.history-scrim{display:block;position:absolute;z-index:4;inset:0;background:#0009;border:0}.mobile-history{display:inline-flex}.chat-head{padding:0 12px}.chat-model{max-width:125px}.chat-feed{padding:16px 12px}.bubble-row{max-width:92%}.chat-composer-wrap{padding:8px 9px 12px}.chat-composer{border-radius:13px}}
        @media(prefers-reduced-motion:reduce){.chat-history{transition:none}}
      `}</style>
      {historyOpen && <button className="history-scrim" aria-label="Close conversation history" onClick={() => setHistoryOpen(false)} />}
      <aside className={`chat-history${historyOpen ? " open" : ""}`}>
        <div className="history-head"><span className="history-title">Conversations</span><button className="chat-tool" onClick={() => void newConversation()} aria-label="New conversation"><Plus size={16}/></button></div>
        <div className="history-list">
          {conversations.length ? conversations.map(item => <button key={item.id} className={`history-item${conversationId === item.id ? " active" : ""}`} onClick={() => void openConversation(item)}>{item.title || "New conversation"}</button>) : <p style={{color:"#777985",fontSize:10,padding:10}}>No conversations yet.</p>}
        </div>
      </aside>
      <div className="chat-main">
        <header className="chat-head">
          <div className="chat-identity"><button className="chat-tool mobile-history" onClick={() => setHistoryOpen(true)} aria-label="Open conversation history"><Menu size={17}/></button><span className="chat-avatar"><Bot size={18}/></span><span><strong>Spark AI</strong><small>{status === "streaming" ? "Responding…" : chatEnabled ? "Online · Groq Free" : "Temporarily unavailable"}</small></span></div>
          <div className="chat-head-actions"><select className="chat-model" aria-label="Selected AI model" value={model} onChange={e => setModel(e.target.value)}><option value={GROQ_MODEL_ID}>GPT-OSS 120B · Groq</option></select></div>
        </header>
        <div className="chat-feed" ref={feedRef} aria-live="polite">
          {loading ? <div className="chat-empty"><div className="chat-empty-icon"><Bot size={25}/></div><h2>Opening your workspace</h2><p>Loading your conversations and checking the chat connection.</p></div> : messages.length === 0 ? <div className="chat-empty"><div className="chat-empty-icon"><Bot size={25}/></div><h2>What can I help you with?</h2><p>Ask a question, work through an idea, or continue a project. Your conversation stays within this signed-in account.</p></div> : messages.map(message => <article key={message.id} className={`bubble-row ${message.role}`}><span className="bubble-label">{message.role === "user" ? "YOU" : "SPARK AI"}</span><div className="bubble">{message.parts.map((part, index) => part.type === "text" ? (message.role === "assistant" ? <SparkMarkdown key={`${message.id}-${index}`} content={part.text}/> : <p key={`${message.id}-${index}`}>{part.text}</p>) : null)}</div></article>)}
          {status === "submitted" && <div className="chat-pending">Spark AI is preparing a response…</div>}
          {status === "streaming" && <div className="chat-pending">Spark AI is responding…</div>}
        </div>
        {notice && <div className="chat-notice" role="status">{notice}</div>}
        {error && <div className="chat-notice" role="alert">{error.message || "The response could not be completed."}</div>}
        {voiceNotice && <div className="chat-notice" role="status">{voiceNotice}</div>}
        {attachment && <div className="chat-attachment"><FileText size={14}/><span style={{overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",flex:1}}>{attachment.name}</span><small>{attachment.text.length.toLocaleString()} characters</small><button className="chat-tool" onClick={() => setAttachment(null)} aria-label="Remove attachment"><X size={14}/></button></div>}
        <div className="chat-composer-wrap">
          <div className="chat-composer">
            <textarea value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} placeholder="Message Spark AI…" aria-label="Message Spark AI" rows={2} />
            <div className="composer-bottom">
              <div className="composer-tools">
                <label className="chat-tool" title="Attach a document" aria-label="Attach a document"><Paperclip size={16}/><input type="file" accept=".pdf,.txt,.md,.csv,application/pdf,text/plain,text/markdown,text/csv" disabled={attachmentBusy} style={{display:"none"}} onChange={e => { const file = e.currentTarget.files?.[0]; e.currentTarget.value = ""; if (file) void chooseAttachment(file); }}/></label>
                <button className="chat-tool" onClick={startVoice} aria-label="Voice to text" title="Voice to text"><Mic size={16}/>{voiceActive ? "Listening…" : ""}</button>
                {status === "streaming" ? <button className="chat-tool" onClick={() => stop()} aria-label="Stop response"><Square size={13}/></button> : null}
              </div>
              <button className="send-button" onClick={send} disabled={!chatEnabled || status !== "ready" || (!draft.trim() && !attachment) || loading} aria-label="Send message"><ArrowUp size={18}/></button>
            </div>
          </div>
          <p className="chat-footnote">{chatMessage} · Enter to send, Shift + Enter for a new line. Calls are not available.</p>
        </div>
      </div>
    </section>
  );
}
